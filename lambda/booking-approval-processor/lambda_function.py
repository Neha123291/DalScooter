import json
import boto3
import os
from datetime import datetime, timezone
from botocore.exceptions import ClientError

# Initialize AWS clients
dynamodb = boto3.resource('dynamodb')
sns = boto3.client('sns')

# Environment variables
BOOKINGS_TABLE = os.environ.get('BOOKINGS_TABLE', 'DalScooter-Bookings')
BIKES_TABLE = os.environ.get('BIKES_TABLE', 'DalScooter-BikeInventory')
USERS_TABLE = os.environ.get('USERS_TABLE', 'DalScooter-Users')
SNS_TOPIC_ARN = os.environ.get('SNS_TOPIC_ARN', 'arn:aws:sns:us-east-1:123456789012:dalscooter-notifications')

bookings_table = dynamodb.Table(BOOKINGS_TABLE)
bikes_table = dynamodb.Table(BIKES_TABLE)
users_table = dynamodb.Table(USERS_TABLE)

def approve_booking(booking_data):
    """Approve a booking request"""
    try:
        booking_id = booking_data['bookingId']
        user_id = booking_data['userId']
        bike_id = booking_data['bikeId']
        
        
        # Step 1: Get the booking from DynamoDB
        booking_response = bookings_table.get_item(Key={'bookingId': booking_id})
        if 'Item' not in booking_response:
            return False, f"Booking {booking_id} not found"
        
        booking = booking_response['Item']
        
        # Step 2: Check if booking is still pending
        if booking.get('status') != 'PENDING':
            return False, f"Booking {booking_id} is not pending"
        
        # Step 3: Validate bike availability again
        bike_response = bikes_table.get_item(Key={'bikeId': bike_id})
        if 'Item' not in bike_response:
            return False, f"Bike {bike_id} not found"
        
        bike = bike_response['Item']
        if bike.get('status') != 'ASSIGNED':
            return False, f"Bike {bike_id} is not assigned"
        
        # Step 4: Update booking status to APPROVED
        approval_timestamp = datetime.now(timezone.utc).isoformat()
        
        bookings_table.update_item(
            Key={'bookingId': booking_id},
            UpdateExpression='SET #status = :status, approvalStatus = :approvalStatus, approvalTimestamp = :approvalTimestamp, updatedAt = :updatedAt',
            ExpressionAttributeNames={
                '#status': 'status'
            },
            ExpressionAttributeValues={
                ':status': 'APPROVED',
                ':approvalStatus': 'APPROVED',
                ':approvalTimestamp': approval_timestamp,
                ':updatedAt': approval_timestamp
            }
        )
        
        # Step 5: Update bike status to ACTIVE
        bikes_table.update_item(
            Key={'bikeId': bike_id},
            UpdateExpression='SET #status = :status, currentBookingId = :bookingId, updatedAt = :updatedAt',
            ExpressionAttributeNames={
                '#status': 'status'
            },
            ExpressionAttributeValues={
                ':status': 'ACTIVE',
                ':bookingId': booking_id,
                ':updatedAt': approval_timestamp
            }
        )
        
        # Step 6: Send approval notification
        send_approval_notification(booking, bike)
        
        
        return True, "Booking approved successfully"
        
    except Exception as e:
        return False, f"Error approving booking: {str(e)}"

def reject_booking(booking_data, reason):
    """Reject a booking request"""
    try:
        booking_id = booking_data['bookingId']
        bike_id = booking_data['bikeId']
        
        
        # Update booking status to REJECTED
        rejection_timestamp = datetime.now(timezone.utc).isoformat()
        
        bookings_table.update_item(
            Key={'bookingId': booking_id},
            UpdateExpression='SET #status = :status, approvalStatus = :approvalStatus, rejectionReason = :rejectionReason, rejectionTimestamp = :rejectionTimestamp, updatedAt = :updatedAt',
            ExpressionAttributeNames={
                '#status': 'status'
            },
            ExpressionAttributeValues={
                ':status': 'REJECTED',
                ':approvalStatus': 'REJECTED',
                ':rejectionReason': reason,
                ':rejectionTimestamp': rejection_timestamp,
                ':updatedAt': rejection_timestamp
            }
        )
        
        # Update bike status back to AVAILABLE
        bikes_table.update_item(
            Key={'bikeId': bike_id},
            UpdateExpression='SET #status = :status, currentBookingId = :bookingId, updatedAt = :updatedAt',
            ExpressionAttributeNames={
                '#status': 'status'
            },
            ExpressionAttributeValues={
                ':status': 'AVAILABLE',
                ':bookingId': None,
                ':updatedAt': rejection_timestamp
            }
        )
        
        # Send rejection notification
        send_rejection_notification(booking_data, reason)
        
        
        return True, "Booking rejected successfully"
        
    except Exception as e:
        return False, f"Error rejecting booking: {str(e)}"

def send_approval_notification(booking, bike):
    """Send approval notification to user"""
    try:
        message = f"""
Booking Approved - DALScooter

Booking ID: {booking['bookingId']}
Bike Type: {bike.get('bikeType', 'Unknown')}
Start Time: {booking['startTime']}
End Time: {booking['endTime']}
Access Code: {booking.get('accessCode', 'N/A')}

Your booking has been approved! You can now use your access code to unlock the bike.

Thank you for choosing DALScooter!
        """.strip()
        
        sns.publish(
            TopicArn=SNS_TOPIC_ARN,
            Subject='DALScooter Booking Approved',
            Message=message,
            MessageAttributes={
                'bookingId': {
                    'DataType': 'String',
                    'StringValue': booking['bookingId']
                },
                'userId': {
                    'DataType': 'String',
                    'StringValue': booking['userId']
                },
                'notificationType': {
                    'DataType': 'String',
                    'StringValue': 'booking_approved'
                }
            }
        )
        
        
    except Exception as e:
        pass

def send_rejection_notification(booking_data, reason):
    """Send rejection notification to user"""
    try:
        message = f"""
Booking Rejected - DALScooter

Booking ID: {booking_data['bookingId']}
Reason: {reason}

Unfortunately, your booking request has been rejected. Please try booking a different time or contact support for assistance.

Thank you for choosing DALScooter!
        """.strip()
        
        sns.publish(
            TopicArn=SNS_TOPIC_ARN,
            Subject='DALScooter Booking Rejected',
            Message=message,
            MessageAttributes={
                'bookingId': {
                    'DataType': 'String',
                    'StringValue': booking_data['bookingId']
                },
                'userId': {
                    'DataType': 'String',
                    'StringValue': booking_data['userId']
                },
                'notificationType': {
                    'DataType': 'String',
                    'StringValue': 'booking_rejected'
                }
            }
        )
        
        
    except Exception as e:
        pass

def lambda_handler(event, context):
    """Lambda handler for processing booking approval requests"""
    request_id = context.aws_request_id if context else str(datetime.now().timestamp())
    
    
    processed_count = 0
    failed_count = 0
    
    try:
        # Process each SQS message
        for record in event.get('Records', []):
            try:
                # Parse SNS message from SQS
                if 'Sns' in record:
                    sns_message = json.loads(record['Sns']['Message'])
                else:
                    # Direct SQS message
                    sns_message = json.loads(record['body'])
                
                booking_data = sns_message.get('booking', {})
                approval_action = sns_message.get('action', 'approve')  # approve or reject
                rejection_reason = sns_message.get('reason', '')
                
                
                if approval_action == 'approve':
                    success, message = approve_booking(booking_data)
                elif approval_action == 'reject':
                    success, message = reject_booking(booking_data, rejection_reason)
                else:
                    failed_count += 1
                    continue
                
                if success:
                    processed_count += 1
                else:
                    failed_count += 1
                
            except Exception as record_error:
                failed_count += 1
                continue
        
        
        return {
            'statusCode': 200,
            'body': json.dumps({
                'processedCount': processed_count,
                'failedCount': failed_count,
                'timestamp': datetime.now(timezone.utc).isoformat()
            })
        }
        
    except Exception as e:
        raise e 