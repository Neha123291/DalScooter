import json
import os
import uuid
from datetime import datetime
from decimal import Decimal
import boto3
from botocore.exceptions import ClientError

# Initialize AWS clients
dynamodb = boto3.resource('dynamodb')
table_name = os.environ.get('BIKE_INVENTORY_TABLE_NAME', 'DalScooter-BikeInventory')
bike_table = dynamodb.Table(table_name)

class DecimalEncoder(json.JSONEncoder):
    def default(self, obj):
        if isinstance(obj, Decimal):
            return float(obj)
        return super(DecimalEncoder, self).default(obj)

def error_response(status_code, message, error_type="BadRequest"):
    """Generate standardized error response"""
    return {
        'statusCode': status_code,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
            'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS'
        },
        'body': json.dumps({
            'success': False,
            'error': error_type,
            'message': message
        }, cls=DecimalEncoder)
    }

def success_response(data=None, message="Success"):
    """Generate standardized success response"""
    response_body = {
        'success': True,
        'message': message
    }
    if data is not None:
        response_body['data'] = data
    
    return {
        'statusCode': 200,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
            'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS'
        },
        'body': json.dumps(response_body, cls=DecimalEncoder)
    }

def validate_bike_data(bike_data):
    """Validate bike data before creating or updating"""
    required_fields = ['type', 'hourlyRate', 'accessCode']
    
    for field in required_fields:
        if field not in bike_data or not bike_data[field]:
            return False, f"Missing required field: {field}"
    
    # Validate hourly rate
    try:
        hourly_rate = float(bike_data['hourlyRate'])
        if hourly_rate <= 0:
            return False, "Hourly rate must be greater than 0"
    except (ValueError, TypeError):
        return False, "Invalid hourly rate"
    
    # Validate bike type
    valid_types = ['eBike', 'Gyroscooter', 'Segway', 'Scooter']
    if bike_data['type'] not in valid_types:
        return False, f"Invalid bike type. Must be one of: {', '.join(valid_types)}"
    
    return True, "Valid"

def generate_bike_id():
    """Generate a unique bike ID"""
    return f"BIKE-{uuid.uuid4().hex[:8].upper()}"

def get_franchise_id_from_request(event):
    """Extract franchise ID from request headers, body, or query parameters"""
    # Try to get from headers first
    franchise_id = event.get('headers', {}).get('X-Franchise-ID')
    
    if not franchise_id:
        # Try to get from query parameters
        query_params = event.get('queryStringParameters', {}) or {}
        franchise_id = query_params.get('franchiseId')
    
    if not franchise_id:
        # Try to get from request body
        try:
            body = json.loads(event.get('body', '{}'))
            franchise_id = body.get('franchiseId')
            
            # If no franchiseId but userEmail is provided, get franchise ID from users table
            if not franchise_id and body.get('userEmail'):
                franchise_id = get_franchise_id_from_user_email(body.get('userEmail'))
        except:
            pass
    
    return franchise_id

def get_franchise_id_from_user_email(user_email):
    """Get franchise ID from users table by email"""
    try:
        # Get franchise ID from users table
        users_table_name = os.environ.get('USERS_TABLE_NAME', 'DalScooter-Users')
        users_table = dynamodb.Table(users_table_name)
        
        # Query by email using GSI
        response = users_table.query(
            IndexName='EmailIndex',
            KeyConditionExpression='email = :email',
            ExpressionAttributeValues={':email': user_email}
        )
        
        if response['Items']:
            user_item = response['Items'][0]
            
            # If user has a franchiseId, use it
            if 'franchiseId' in user_item:
                return user_item['franchiseId']
            
            # For franchise users, use the userId directly as franchiseId
            if user_item.get('userType') == 'franchise' and 'userId' in user_item:
                return user_item['userId']
            
            # For non-franchise users, return None
            return None
        
        return None
        
    except Exception as e:
        print(f"Error getting franchise ID from user email: {str(e)}")
        return None

def check_bike_exists(bike_id):
    """Check if a bike exists in the database"""
    try:
        response = bike_table.get_item(Key={'bikeId': bike_id})
        return 'Item' in response
    except ClientError:
        return False

def get_bike_by_id(bike_id):
    """Get bike details by ID"""
    try:
        response = bike_table.get_item(Key={'bikeId': bike_id})
        if 'Item' in response:
            return True, response['Item']
        return False, "Bike not found"
    except ClientError as e:
        return False, f"Error fetching bike: {str(e)}"

def update_bike_status(bike_id, new_status):
    """Update bike status"""
    try:
        bike_table.update_item(
            Key={'bikeId': bike_id},
            UpdateExpression='SET #status = :status, updatedAt = :updatedAt',
            ExpressionAttributeNames={'#status': 'status'},
            ExpressionAttributeValues={
                ':status': new_status,
                ':updatedAt': datetime.utcnow().isoformat()
            }
        )
        return True, "Status updated successfully"
    except ClientError as e:
        return False, f"Error updating bike status: {str(e)}" 