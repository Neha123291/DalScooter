import json
import os
from datetime import datetime
from decimal import Decimal
import boto3
from botocore.exceptions import ClientError
from utils import (
    error_response, 
    success_response, 
    validate_bike_data, 
    generate_bike_id, 
    get_franchise_id_from_request,
    get_franchise_id_from_user_email
)

# Initialize AWS clients
dynamodb = boto3.resource('dynamodb')
table_name = os.environ.get('BIKE_INVENTORY_TABLE_NAME', 'DalScooter-BikeInventory')
bike_table = dynamodb.Table(table_name)

def lambda_handler(event, context):
    """Create a new bike in the inventory"""
    try:
        # Parse request body
        try:
            body = json.loads(event.get('body', '{}'))
        except json.JSONDecodeError:
            return error_response(400, "Invalid JSON in request body")
        
        # Get user email from request body (same as booking system)
        user_email = body.get('userEmail')
        if not user_email:
            return error_response(400, "userEmail is required in request body")
        
        # Get franchise ID from user email
        franchise_id = get_franchise_id_from_user_email(user_email)
        if not franchise_id:
            return error_response(400, "Could not determine franchise ID from user email")
        
        # Validate bike data
        is_valid, validation_message = validate_bike_data(body)
        if not is_valid:
            return error_response(400, validation_message)
        
        # Generate unique bike ID
        bike_id = generate_bike_id()
        current_time = datetime.utcnow().isoformat()
        
        # Prepare bike item
        bike_item = {
            'bikeId': bike_id,
            'franchiseId': franchise_id,
            'type': body['type'],
            'status': 'AVAILABLE',
            'hourlyRate': Decimal(str(body['hourlyRate'])),
            'accessCode': body['accessCode'],
            'createdAt': current_time,
            'updatedAt': current_time
        }
        
        # Add optional fields
        if 'discountCode' in body:
            bike_item['discountCode'] = body['discountCode']
        
        if 'features' in body:
            bike_item['features'] = body['features']
        
        if 'location' in body:
            bike_item['location'] = body['location']
        
        if 'description' in body:
            bike_item['description'] = body['description']
        
        # Save to DynamoDB
        bike_table.put_item(Item=bike_item)
        
        return success_response(bike_item, "Bike created successfully")
        
    except ClientError as e:
        print(f"Error creating bike: {str(e)}")
        return error_response(500, f"Database error: {str(e)}", "InternalServerError")
    except Exception as e:
        print(f"Unexpected error: {str(e)}")
        return error_response(500, f"Unexpected error: {str(e)}", "InternalServerError") 