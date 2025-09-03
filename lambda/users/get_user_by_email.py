import json
import boto3
import os
from botocore.exceptions import ClientError
from utils import error_response

# Initialize AWS clients
dynamodb = boto3.resource('dynamodb')
table_name = os.environ.get('USERS_TABLE_NAME', 'DalScooter-Users')

users_table = dynamodb.Table(table_name)

def get_user_by_email(email, cors_headers):
    """Get user details by email"""
    try:
        if not email:
            return error_response('Email is required', 400, cors_headers)
        
        # Query users table by email using the EmailIndex GSI
        response = users_table.query(
            IndexName='EmailIndex',
            KeyConditionExpression='email = :email',
            ExpressionAttributeValues={':email': email}
        )
        
        if not response['Items']:
            return error_response(f'User with email {email} not found', 404, cors_headers)
        
        user_data = response['Items'][0]
        
        # Return user data (excluding sensitive information)
        return {
            'statusCode': 200,
            'headers': cors_headers,
            'body': json.dumps({
                'userId': user_data.get('userId'),
                'email': user_data.get('email'),
                'fullName': user_data.get('fullName'),
                'firstName': user_data.get('firstName'),
                'lastName': user_data.get('lastName'),
                'userType': user_data.get('userType', 'customer'),
                'franchiseId': user_data.get('franchiseId'),
                'franchiseName': user_data.get('franchiseName'),
                'phone': user_data.get('phone'),
                'isActive': user_data.get('isActive', True),
                'createdAt': user_data.get('createdAt')
            })
        }
    except ClientError as e:
        return error_response(f'Error fetching user: {str(e)}', 500, cors_headers)
    except Exception as e:
        return error_response(f'Error fetching user: {str(e)}', 500, cors_headers) 