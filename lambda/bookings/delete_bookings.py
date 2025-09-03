import json
import boto3
import os
from datetime import datetime
from botocore.exceptions import ClientError
from utils import error_response

# Initialize AWS clients
dynamodb = boto3.resource('dynamodb')
table_name = os.environ.get('BOOKINGS_TABLE_NAME', 'DalScooter-Bookings')
bikes_table_name = os.environ.get('BIKES_TABLE_NAME', 'DalScooter-BikeInventory')

bookings_table = dynamodb.Table(table_name)
bikes_table = dynamodb.Table(bikes_table_name)

def cancel_booking(booking_id, cors_headers):
    """Cancel a booking by setting status to CANCELLED and updating bike status"""
    try:
        # First, get the booking details to find the bike ID
        booking_response = bookings_table.get_item(Key={'bookingId': booking_id})
        if 'Item' not in booking_response:
            return error_response('Booking not found', 404, cors_headers)
        
        booking = booking_response['Item']
        bike_id = booking.get('bikeId')
        current_status = booking.get('status')
        
        # Check if booking can be cancelled
        if current_status in ['CANCELLED', 'COMPLETED']:
            return error_response(f'Booking cannot be cancelled. Current status: {current_status}', 400, cors_headers)
        
        # Update booking status to CANCELLED
        cancellation_timestamp = datetime.utcnow().isoformat()
        bookings_table.update_item(
            Key={'bookingId': booking_id},
            UpdateExpression='SET #status = :status, cancellationTimestamp = :cancellationTimestamp, #updatedAt = :updatedAt',
            ExpressionAttributeNames={
                '#status': 'status',
                '#updatedAt': 'updatedAt'
            },
            ExpressionAttributeValues={
                ':status': 'CANCELLED',
                ':cancellationTimestamp': cancellation_timestamp,
                ':updatedAt': cancellation_timestamp
            }
        )
        
        # Update bike status to AVAILABLE
        if bike_id:
            try:
                bikes_table.update_item(
                    Key={'bikeId': bike_id},
                    UpdateExpression='SET #status = :status, updatedAt = :updatedAt',
                    ExpressionAttributeNames={
                        '#status': 'status'
                    },
                    ExpressionAttributeValues={
                        ':status': 'AVAILABLE',
                        ':updatedAt': cancellation_timestamp
                    }
                )
                print(f"Updated bike {bike_id} status to AVAILABLE after cancellation")
            except Exception as bike_error:
                print(f"Warning: Failed to update bike status: {str(bike_error)}")
        
        return {
            'statusCode': 200,
            'headers': cors_headers,
            'body': json.dumps({
                'message': 'Booking cancelled successfully',
                'bookingId': booking_id,
                'bikeId': bike_id
            })
        }
    except ClientError as e:
        if e.response['Error']['Code'] == 'ResourceNotFoundException':
            return error_response('Booking not found', 404, cors_headers)
        else:
            return error_response(f'Error cancelling booking: {str(e)}', 500, cors_headers)
    except Exception as e:
        return error_response(f'Error cancelling booking: {str(e)}', 500, cors_headers)

 