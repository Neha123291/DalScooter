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
    get_franchise_id_from_request,
    get_bike_by_id
)

# Initialize AWS clients
dynamodb = boto3.resource('dynamodb')
table_name = os.environ.get('BIKE_INVENTORY_TABLE_NAME', 'DalScooter-BikeInventory')
bike_table = dynamodb.Table(table_name)

def lambda_handler(event, context):
    """Update an existing bike in the inventory"""
    try:
        # Get bike ID from path parameters
        bike_id = event.get('pathParameters', {}).get('bikeId')
        if not bike_id:
            return error_response(400, "Bike ID is required")
        
        # Parse request body
        try:
            body = json.loads(event.get('body', '{}'))
        except json.JSONDecodeError:
            return error_response(400, "Invalid JSON in request body")
        
        # Get franchise ID
        franchise_id = get_franchise_id_from_request(event)
        if not franchise_id:
            return error_response(400, "Franchise ID is required")
        
        # Check if bike exists and belongs to franchise
        bike_exists, bike_data = get_bike_by_id(bike_id)
        if not bike_exists:
            return error_response(404, "Bike not found")
        
        if bike_data.get('franchiseId') != franchise_id:
            return error_response(403, "Access denied: Bike does not belong to this franchise")
        
        # Validate update data if provided
        if 'type' in body or 'hourlyRate' in body or 'accessCode' in body:
            validation_data = {
                'type': body.get('type', bike_data.get('type')),
                'hourlyRate': body.get('hourlyRate', bike_data.get('hourlyRate')),
                'accessCode': body.get('accessCode', bike_data.get('accessCode'))
            }
            is_valid, validation_message = validate_bike_data(validation_data)
            if not is_valid:
                return error_response(400, validation_message)
        
        # Build update expression
        update_expression = "SET updatedAt = :updatedAt"
        expression_attribute_values = {
            ':updatedAt': datetime.utcnow().isoformat()
        }
        expression_attribute_names = {}
        
        # Add fields to update
        fields_to_update = [
            'type', 'hourlyRate', 'accessCode', 'discountCode', 
            'features', 'location', 'description', 'status'
        ]
        
        for field in fields_to_update:
            if field in body:
                if field in ['hourlyRate']:
                    expression_attribute_values[f':{field}'] = Decimal(str(body[field]))
                else:
                    expression_attribute_values[f':{field}'] = body[field]
                
                expression_attribute_names[f'#{field}'] = field
                update_expression += f", #{field} = :{field}"
        
        # Update bike in DynamoDB
        bike_table.update_item(
            Key={'bikeId': bike_id},
            UpdateExpression=update_expression,
            ExpressionAttributeNames=expression_attribute_names,
            ExpressionAttributeValues=expression_attribute_values,
            ReturnValues="ALL_NEW"
        )
        
        # Get updated bike data
        _, updated_bike = get_bike_by_id(bike_id)
        
        return success_response(updated_bike, "Bike updated successfully")
        
    except ClientError as e:
        print(f"Error updating bike: {str(e)}")
        return error_response(500, f"Database error: {str(e)}", "InternalServerError")
    except Exception as e:
        print(f"Unexpected error: {str(e)}")
        return error_response(500, f"Unexpected error: {str(e)}", "InternalServerError") 