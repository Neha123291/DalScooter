import json
import os

import boto3
from delete_bookings import cancel_booking

# Import separated API modules
from get_bookings import get_booking_by_id, get_franchise_bookings, get_user_bookings
from post_bookings import create_booking
from put_bookings import update_booking

# from approve_bookings import approve_booking, reject_booking, complete_expired_bookings
from utils import error_response, get_cors_headers

# Initialize AWS clients
dynamodb = boto3.resource('dynamodb')
table_name = os.environ.get('BOOKINGS_TABLE_NAME', 'DalScooter-Bookings')
bikes_table_name = os.environ.get('BIKES_TABLE_NAME', 'DalScooter-BikeInventory')

bookings_table = dynamodb.Table(table_name)
bikes_table = dynamodb.Table(bikes_table_name)

def lambda_handler(event, context):
    """Lambda handler for booking operations"""
    
    # Get CORS headers

    cors_headers = get_cors_headers()
    
    # Handle OPTIONS request for CORS
    if event.get('httpMethod') == 'OPTIONS':
        return {
            'statusCode': 200,
            'headers': cors_headers,
            'body': json.dumps({'message': 'OK'})
        }
    
    try:
        http_method = event.get('httpMethod')
        path_parameters = event.get('pathParameters', {})
        query_parameters = event.get('queryStringParameters', {}) or {}
        body = event.get('body', '{}')
        
        if isinstance(body, str):
            body = json.loads(body) if body else {}
        
        if http_method == 'GET':
            if query_parameters.get('bookingId'):
                return get_booking_by_id(query_parameters.get('bookingId'), cors_headers)
            
            elif query_parameters.get('userId'):
                return get_user_bookings(query_parameters.get('userId'), cors_headers)
            elif query_parameters.get('franchiseId'):
                return get_franchise_bookings(query_parameters.get('franchiseId'), cors_headers)
            else:
                return error_response('Either userId, franchiseId, or bookingId is required', 400, cors_headers)
        elif http_method == 'POST':
            return create_booking(body, cors_headers)
        elif http_method == 'PUT':
            if query_parameters.get('bookingId'):
                return update_booking(query_parameters.get('bookingId'), body, cors_headers)
            else:
                return error_response('Booking ID required for update (use ?bookingId=xxx)', 400, cors_headers)
        elif http_method == 'DELETE':
            if query_parameters.get('bookingId'):
                return cancel_booking(query_parameters.get('bookingId'), cors_headers)
            else:
                return error_response('Booking ID required for deletion (use ?bookingId=xxx)', 400, cors_headers)
        else:
            return error_response('Unsupported HTTP method', 405, cors_headers)
            
    except Exception as e:
        return error_response(f'Internal server error: {str(e)}', 500, cors_headers) 