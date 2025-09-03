import json
import boto3
import os
from datetime import datetime
from decimal import Decimal
from botocore.exceptions import ClientError
from utils import error_response

# Initialize AWS clients
dynamodb = boto3.resource('dynamodb')
table_name = os.environ.get('BOOKINGS_TABLE_NAME', 'DalScooter-Bookings')
bikes_table_name = os.environ.get('BIKES_TABLE_NAME', 'DalScooter-BikeInventory')

bookings_table = dynamodb.Table(table_name)
bikes_table = dynamodb.Table(bikes_table_name)

def update_booking(booking_id, update_data, cors_headers):
    """Update an existing booking"""
    try:
        # Get existing booking
        response = bookings_table.get_item(Key={'bookingId': booking_id})
        
        if 'Item' not in response:
            return error_response('Booking not found', 404, cors_headers)
        
        booking = response['Item']
        
        # Update fields
        update_expressions = []
        expression_attribute_values = {}
        expression_attribute_names = {}
        
        # Fields that can be updated
        updatable_fields = ['startTime', 'endTime', 'status', 'accessCode']
        
        for field in updatable_fields:
            if field in update_data:
                update_expressions.append(f'#{field} = :{field}')
                expression_attribute_names[f'#{field}'] = field
                expression_attribute_values[f':{field}'] = update_data[field]
        
        # Add updatedAt timestamp
        update_expressions.append('#updatedAt = :updatedAt')
        expression_attribute_names['#updatedAt'] = 'updatedAt'
        expression_attribute_values[':updatedAt'] = datetime.utcnow().isoformat()
        
        # Update duration if time changed
        if 'startTime' in update_data or 'endTime' in update_data:
            start_time = datetime.fromisoformat(update_data.get('startTime', booking['startTime']).replace('Z', '+00:00'))
            end_time = datetime.fromisoformat(update_data.get('endTime', booking['endTime']).replace('Z', '+00:00'))
            duration_hours = (end_time - start_time).total_seconds() / 3600
            
            update_expressions.append('#durationHours = :durationHours')
            expression_attribute_names['#durationHours'] = 'durationHours'
            expression_attribute_values[':durationHours'] = Decimal(str(round(duration_hours, 2)))
        
        if not update_expressions:
            return error_response('No valid fields to update', 400, cors_headers)
        
        # Update in DynamoDB
        bookings_table.update_item(
            Key={'bookingId': booking_id},
            UpdateExpression='SET ' + ', '.join(update_expressions),
            ExpressionAttributeNames=expression_attribute_names,
            ExpressionAttributeValues=expression_attribute_values
        )
        
        # Get updated booking
        updated_response = bookings_table.get_item(Key={'bookingId': booking_id})
        updated_booking = updated_response['Item']
        
        return {
            'statusCode': 200,
            'headers': cors_headers,
            'body': json.dumps({
                'message': 'Booking updated successfully',
                'booking': updated_booking
            }, default=str) 
        }
    except Exception as e:
        return error_response(f'Error updating booking: {str(e)}', 500, cors_headers)

 