import json
import os
from datetime import datetime
import boto3
from botocore.exceptions import ClientError
from utils import error_response, success_response, get_franchise_id_from_user_email

# Initialize AWS clients
dynamodb = boto3.resource('dynamodb')
table_name = os.environ.get('BIKE_INVENTORY_TABLE_NAME', 'DalScooter-BikeInventory')
bike_table = dynamodb.Table(table_name)

def lambda_handler(event, context):
    """Get bikes for a franchise with optional filtering"""
    try:
        # Get user email from query parameters (same as POST approach)
        query_params = event.get('queryStringParameters', {}) or {}
        user_email = query_params.get('userEmail')
        
        if not user_email:
            return error_response(400, "userEmail is required in query parameters")
        
        # Get franchise ID from user email
        franchise_id = get_franchise_id_from_user_email(user_email)
        if not franchise_id:
            return error_response(400, "Could not determine franchise ID from user email")
        
        # Parse query parameters
        query_params = event.get('queryStringParameters', {}) or {}
        status_filter = query_params.get('status')
        type_filter = query_params.get('type')
        limit = int(query_params.get('limit', 50))
        next_token = query_params.get('nextToken')
        
        # Build query parameters
        query_params_dynamo = {
            'IndexName': 'FranchiseIndex',
            'KeyConditionExpression': 'franchiseId = :franchiseId',
            'ExpressionAttributeValues': {
                ':franchiseId': franchise_id
            },
            'Limit': limit
        }
        
        # Add status filter if provided
        if status_filter:
            query_params_dynamo['FilterExpression'] = '#status = :status'
            query_params_dynamo['ExpressionAttributeNames'] = {'#status': 'status'}
            query_params_dynamo['ExpressionAttributeValues'][':status'] = status_filter
        
        # Add type filter if provided
        if type_filter:
            if 'FilterExpression' in query_params_dynamo:
                query_params_dynamo['FilterExpression'] += ' AND #type = :type'
                query_params_dynamo['ExpressionAttributeNames']['#type'] = 'type'
            else:
                query_params_dynamo['FilterExpression'] = '#type = :type'
                query_params_dynamo['ExpressionAttributeNames'] = {'#type': 'type'}
            query_params_dynamo['ExpressionAttributeValues'][':type'] = type_filter
        
        # Add pagination token if provided
        if next_token:
            query_params_dynamo['ExclusiveStartKey'] = json.loads(next_token)
        
        # Query bikes
        response = bike_table.query(**query_params_dynamo)
        
        bikes = response.get('Items', [])
        next_token = response.get('LastEvaluatedKey')
        
        # Format response
        result = {
            'bikes': bikes,
            'totalCount': len(bikes),
            'hasMore': 'LastEvaluatedKey' in response
        }
        
        if next_token:
            result['nextToken'] = json.dumps(next_token)
        
        return success_response(result, "Bikes retrieved successfully")
        
    except ClientError as e:
        print(f"Error querying bikes: {str(e)}")
        return error_response(500, f"Database error: {str(e)}", "InternalServerError")
    except Exception as e:
        print(f"Unexpected error: {str(e)}")
        return error_response(500, f"Unexpected error: {str(e)}", "InternalServerError") 