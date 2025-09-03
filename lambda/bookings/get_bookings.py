import json
import boto3
import os
from botocore.exceptions import ClientError
from utils import error_response, decimal_default

# Initialize AWS clients
dynamodb = boto3.resource('dynamodb')
table_name = os.environ.get('BOOKINGS_TABLE_NAME', 'DalScooter-Bookings')
bikes_table_name = os.environ.get('BIKES_TABLE_NAME', 'DalScooter-BikeInventory')

bookings_table = dynamodb.Table(table_name)
bikes_table = dynamodb.Table(bikes_table_name)

def get_user_bookings(user_id, cors_headers):
    """Get all bookings for a specific user by userId or email"""
    try:
        if not user_id:
            return error_response('User ID or email is required', 400, cors_headers)
        
        # Initialize users table for email lookup
        users_table_name = os.environ.get('USERS_TABLE_NAME', 'DalScooter-Users')
        users_table = dynamodb.Table(users_table_name)
        
        # Resolve userId from email if needed
        actual_user_id = user_id
        if '@' in user_id:
            try:
                # Query users table by email using GSI
                user_response = users_table.query(
                    IndexName='EmailIndex',
                    KeyConditionExpression='email = :email',
                    ExpressionAttributeValues={':email': user_id}
                )
                
                if user_response['Items']:
                    actual_user_id = user_response['Items'][0]['userId']
                else:
                    return error_response(f'User with email {user_id} not found', 404, cors_headers)
            except Exception as e:
                return error_response(f'Error looking up user by email: {str(e)}', 500, cors_headers)
        
        # Now query bookings using the actual userId
        response = bookings_table.query(
            IndexName='UserBookingIndex',
            KeyConditionExpression='userId = :user_id',
            ExpressionAttributeValues={':user_id': actual_user_id}
        )
        
        bookings = response.get('Items', [])
        
        # Enrich bookings with bike details
        for booking in bookings:
            if 'bikeId' in booking:
                try:
                    bike_response = bikes_table.get_item(Key={'bikeId': booking['bikeId']})
                    if 'Item' in bike_response:
                        booking['bikeDetails'] = bike_response['Item']
                except Exception as e:
                    # Log error but don't fail the entire request
                    booking['bikeDetails'] = None
        
        return {
            'statusCode': 200,
            'headers': cors_headers,
            'body': json.dumps({
                'bookings': bookings,
                'count': len(bookings),
                'queryType': 'user_bookings',
                'userId': actual_user_id,
                'originalQuery': user_id
            }, default=decimal_default)
        }
    except Exception as e:
        return error_response(f'Error fetching user bookings: {str(e)}', 500, cors_headers)

def get_franchise_bookings(franchise_id, cors_headers):
    """Get all bookings for a specific franchise"""
    try:
        if not franchise_id:
            return error_response('Franchise ID is required', 400, cors_headers)
        
        # Check if franchise_id is an email (contains @)
        if '@' in franchise_id:
            # Look up the actual franchise ID from the users table
            users_table_name = os.environ.get('USERS_TABLE_NAME', 'DalScooter-Users')
            users_table = dynamodb.Table(users_table_name)
            
            try:
                # Query users table by email using GSI
                user_response = users_table.query(
                    IndexName='EmailIndex',
                    KeyConditionExpression='email = :email',
                    ExpressionAttributeValues={':email': franchise_id}
                )
                
                if user_response['Items']:
                    user_item = user_response['Items'][0]
                    
                    # If user has a franchiseId, use it
                    if 'franchiseId' in user_item:
                        actual_franchise_id = user_item['franchiseId']
                    # For franchise users, use the userId directly as franchiseId
                    elif user_item.get('userType') == 'franchise' and 'userId' in user_item:
                        actual_franchise_id = user_item['userId']
                    else:
                        return error_response('User is not a franchise user', 403, cors_headers)
                else:
                    return error_response('User not found', 404, cors_headers)
            except Exception as e:
                return error_response(f'Error looking up user by email: {str(e)}', 500, cors_headers)
        else:
            # Use the franchise_id directly if it's not an email
            actual_franchise_id = franchise_id
        
        response = bookings_table.query(
            IndexName='FranchiseBookingIndex',
            KeyConditionExpression='franchiseId = :franchise_id',
            ExpressionAttributeValues={':franchise_id': actual_franchise_id}
        )
        
        bookings = response.get('Items', [])
        
        # Enrich bookings with bike details
        for booking in bookings:
            if 'bikeId' in booking:
                try:
                    bike_response = bikes_table.get_item(Key={'bikeId': booking['bikeId']})
                    if 'Item' in bike_response:
                        booking['bikeDetails'] = bike_response['Item']
                except Exception as e:
                    # Log error but don't fail the entire request
                    booking['bikeDetails'] = None
        
        return {
            'statusCode': 200,
            'headers': cors_headers,
            'body': json.dumps({
                'bookings': bookings,
                'count': len(bookings),
                'queryType': 'franchise_bookings',
                'franchiseId': actual_franchise_id,
                'originalQuery': franchise_id
            }, default=decimal_default)
        }
    except Exception as e:
        return error_response(f'Error fetching franchise bookings: {str(e)}', 500, cors_headers)

def get_booking_by_id(booking_id, cors_headers):
    """Get a specific booking by ID"""
    try:
        response = bookings_table.get_item(Key={'bookingId': booking_id})
        
        if 'Item' not in response:
            return error_response('Booking not found', 404, cors_headers)
        
        booking = response['Item']
        
        # Get bike details if bikeId exists
        if 'bikeId' in booking:
            try:
                bike_response = bikes_table.get_item(Key={'bikeId': booking['bikeId']})
                if 'Item' in bike_response:
                    booking['bikeDetails'] = bike_response['Item']
            except Exception as e:
                # Log error but don't fail the entire request
                booking['bikeDetails'] = None
        
        return {
            'statusCode': 200,
            'headers': cors_headers,
            'body': json.dumps({
                'booking': booking
            }, default=decimal_default)
        }
    except Exception as e:
        return error_response(f'Error fetching booking: {str(e)}', 500, cors_headers)

 