import json
import os
from datetime import datetime
import boto3
from botocore.exceptions import ClientError
from utils import (
    error_response, 
    success_response, 
    get_franchise_id_from_request,
    get_bike_by_id
)

# Initialize AWS clients
dynamodb = boto3.resource('dynamodb')
table_name = os.environ.get('BIKE_INVENTORY_TABLE_NAME', 'DalScooter-BikeInventory')
bike_table = dynamodb.Table(table_name)

def lambda_handler(event, context):
    """Soft delete a bike from the inventory by updating status to DELETED"""
    try:
        # Get bike ID from path parameters
        bike_id = event.get('pathParameters', {}).get('bikeId')
        if not bike_id:
            return error_response(400, "Bike ID is required")
        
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
        
        # Check if bike is currently booked
        if bike_data.get('status') == 'BOOKED':
            return error_response(409, "Cannot delete bike that is currently booked")
        
        # Soft delete by updating status to DELETED
        try:
            bike_table.update_item(
                Key={'bikeId': bike_id},
                UpdateExpression='SET #status = :status, updatedAt = :updatedAt',
                ExpressionAttributeNames={'#status': 'status'},
                ExpressionAttributeValues={
                    ':status': 'DELETED',
                    ':updatedAt': datetime.utcnow().isoformat()
                }
            )
            
            return success_response(None, "Bike deleted successfully")
            
        except ClientError as e:
            print(f"Error deleting bike: {str(e)}")
            return error_response(500, f"Database error: {str(e)}", "InternalServerError")
        
    except ClientError as e:
        print(f"Error accessing bike: {str(e)}")
        return error_response(500, f"Database error: {str(e)}", "InternalServerError")
    except Exception as e:
        print(f"Unexpected error: {str(e)}")
        return error_response(500, f"Unexpected error: {str(e)}", "InternalServerError") 