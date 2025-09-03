import json
import os
import uuid
from datetime import datetime
from decimal import Decimal

import boto3
from utils import error_response

# Initialize AWS clients
dynamodb = boto3.resource('dynamodb')
sns = boto3.client('sns')

# Environment variables
table_name = os.environ.get('BOOKINGS_TABLE_NAME', 'DalScooter-Bookings')
bikes_table_name = os.environ.get('BIKES_TABLE_NAME', 'DalScooter-BikeInventory')
users_table_name = os.environ.get('USERS_TABLE_NAME', 'DalScooter-Users')
SNS_TOPIC_ARN = os.environ.get('USER_NOTIFICATION_TOPIC_ARN')

bookings_table = dynamodb.Table(table_name)
bikes_table = dynamodb.Table(bikes_table_name)
users_table = dynamodb.Table(users_table_name)

def find_available_bike(bike_type):
    """Find an available bike of the specified type"""
    try:
        response = bikes_table.scan(
            FilterExpression='#type = :bikeType AND #status = :status',
            ExpressionAttributeNames={
                '#type': 'type',
                '#status': 'status'
            },
            ExpressionAttributeValues={
                ':bikeType': bike_type,
                ':status': 'AVAILABLE'
            }
        )
        
        if not response['Items']:
            return False, f"No available {bike_type} bikes found"
        
        return True, response['Items'][0]
        
    except Exception as e:
        return False, f"Error finding available bike: {str(e)}"

def get_bike_details(bike_id):
    """Get bike details from bike inventory table"""
    try:
        response = bikes_table.get_item(Key={'bikeId': bike_id})
        
        if 'Item' not in response:
            return False, f"Bike {bike_id} not found in inventory"
        
        return True, response['Item']
        
    except Exception as e:
        return False, f"Error fetching bike details: {str(e)}"



def update_bike_status(bike_id, new_status):
    """Update bike status in bike inventory table"""
    try:
        bikes_table.update_item(
            Key={'bikeId': bike_id},
            UpdateExpression='SET #status = :status, updatedAt = :updatedAt',
            ExpressionAttributeNames={
                '#status': 'status'
            },
            ExpressionAttributeValues={
                ':status': new_status,
                ':updatedAt': datetime.utcnow().isoformat()
            }
        )
        return True, "Bike status updated"
        
    except Exception as e:
        return False, f"Error updating bike status: {str(e)}"



def get_user_by_email(email):
    """Get user details from users table by email"""
    try:
        # Query by email using GSI
        response = users_table.query(
            IndexName='EmailIndex',
            KeyConditionExpression='email = :email',
            ExpressionAttributeValues={':email': email}
        )
        
        if response['Items']:
            return True, response['Items'][0]
        
        return False, f"User with email {email} not found in system"
        
    except Exception as e:
        return False, f"Error checking user: {str(e)}"



def check_booking_conflicts(user_id, bike_id, start_time, end_time):
    """Check for booking conflicts (simplified version)"""
    try:
        # For now, skip conflict checking as GSIs might not exist
        return True, "Conflict checking skipped"
        
    except Exception as e:
        return True, "Conflict checking skipped"


def decimal_serializer(obj):
    """Custom JSON serializer for Decimal objects"""
    if isinstance(obj, Decimal):
        return float(obj)
    raise TypeError(f"Object of type {type(obj)} is not JSON serializable")


def send_booking_approval_request(booking_data):
    """Send booking request to SNS for approval processing"""
    try:
        request_id = str(uuid.uuid4())
        booking_data['action'] = 'approve'
        booking_data['timestamp'] = datetime.utcnow().isoformat()
        booking_data['requestId'] = request_id

        sns_response = sns.publish(
            TopicArn=SNS_TOPIC_ARN,
            Message=json.dumps(booking_data, default=decimal_serializer),
            Subject="DALScooter Booking Notification",
            MessageGroupId="booking-approval",
            MessageDeduplicationId=request_id
        )
        return True, sns_response['MessageId']
        
    except Exception as e:
        return False, str(e)

def create_booking(booking_data, cors_headers):
    """Create a new booking with validation and approval workflow"""
    try:
        # Validate required fields
        required_fields = ['userId', 'bikeType', 'startTime', 'endTime']
        for field in required_fields:
            if field not in booking_data:
                return error_response(f'Missing required field: {field}', 400, cors_headers)
        
        user_email = booking_data['userId']
        bike_type = booking_data['bikeType']
        start_time = booking_data['startTime']
        end_time = booking_data['endTime']
        
        # Find available bike
        bike_found, bike_result = find_available_bike(bike_type)
        if not bike_found:
            return error_response(f'Bike assignment failed: {bike_result}', 400, cors_headers)
        
        bike_id = bike_result['bikeId']
        franchise_id = bike_result.get('franchiseId')  # Get franchise ID from the bike
        
        # Update bike status to ASSIGNED
        bike_status_updated = update_bike_status(bike_id, 'ASSIGNED')
        if not bike_status_updated[0]:
            return error_response(f'Failed to update bike status: {bike_status_updated[1]}', 400, cors_headers)
        
        # Get user details
        user_valid, user_result = get_user_by_email(user_email)
        if not user_valid:
            return error_response(f'User validation failed: {user_result}', 400, cors_headers)
        
        actual_user_id = user_result.get('userId', user_email)
        
        # Create booking
        booking_id = str(uuid.uuid4())
        
        # Calculate duration
        start_time_dt = datetime.fromisoformat(start_time.replace('Z', '+00:00'))
        end_time_dt = datetime.fromisoformat(end_time.replace('Z', '+00:00'))
        duration_hours = (end_time_dt - start_time_dt).total_seconds() / 3600
        
        # Get the access code from the bike inventory
        bike_access_code = bike_result.get('accessCode', '')
        
        booking_item = {
            'bookingId': booking_id,
            'userId': actual_user_id,
            'bikeId': bike_id,
            'franchiseId': franchise_id,  # Associate booking with franchise
            'bikeType': bike_type,
            'startTime': start_time,
            'endTime': end_time,
            'durationHours': Decimal(str(round(duration_hours, 2))),
            'status': 'PENDING',
            'approvalStatus': 'PENDING',
            'userEmail': user_email,
            'userName': f"{user_result.get('firstName', '')} {user_result.get('lastName', '')}".strip(),
            'accessCode': bike_access_code,  # Use the access code from bike inventory
            'createdAt': datetime.utcnow().isoformat(),
            'updatedAt': datetime.utcnow().isoformat()
        }
        
        # Store in DynamoDB
        bookings_table.put_item(Item=booking_item)
        
        # Send SNS notification
        notification_sent, notification_message_id = send_booking_approval_request(booking_item)
        
        return {
            'statusCode': 201,
            'headers': cors_headers,
            'body': json.dumps({
                'message': 'Booking request created successfully and sent for approval',
                'booking': booking_item,
                'approvalStatus': 'PENDING',
                'notificationMessageId': notification_message_id if notification_sent else None
            }, default=str) 
        }
        
    except Exception as e:
        return error_response(f'Error creating booking: {str(e)}', 500, cors_headers)
