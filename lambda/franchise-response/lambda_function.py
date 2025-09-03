import json
import boto3
import os
import uuid
from datetime import datetime, timezone

# Initialize AWS clients
dynamodb = boto3.resource('dynamodb')

# Environment variables
MESSAGE_LOGS_TABLE = os.environ.get('MESSAGE_LOGS_TABLE')
USERS_TABLE = os.environ.get('USERS_TABLE')

def lambda_handler(event, context):
    """
    Lambda function for franchise operators to respond to customer concerns
    Expected input:
    {
        "messageThreadId": "string",  # Thread ID for the concern
        "userId": "string",  # Franchise operator user ID
        "franchiseId": "string",
        "customerId": "string",
        "responseMessage": "string",
        "bookingReference": "string",
        "resolutionStatus": "resolved|in_progress|escalated"
    }
    """
    try:
        # Handle CORS preflight
        if event.get('httpMethod') == 'OPTIONS':
            return {
                'statusCode': 200,
                'headers': {
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'POST, GET, PUT, DELETE, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
                    'Access-Control-Max-Age': '86400'
                },
                'body': json.dumps({'message': 'CORS preflight successful'})
            }
        
        # Parse request body
        if 'body' in event:
            body = json.loads(event['body']) if isinstance(event['body'], str) else event['body']
        else:
            body = event
            
        # Validate required fields
        required_fields = [
            'franchiseId', 
            'responseMessage', 
            'userId', 
            'customerId', 
            'messageThreadId', 
            'bookingReference'
        ]
        for field in required_fields:
            if not body.get(field):
                return {
                'statusCode': 400,
                'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'POST, GET, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With'
            },
                    'body': json.dumps({
                        'error': f'Missing required field: {field}',
                        'success': False
                    })
                }
        
        # Extract data
        franchise_id = body['franchiseId']
        response_message = body['responseMessage']
        resolution_status = body.get('resolutionStatus', 'in_progress')
        user_id = body.get('userId', 'unknown')
        customer_id = body.get('customerId', None)
        thread_id = body['messageThreadId']
        booking_reference = body['bookingReference']
        
        # Validate franchise operator exists
        users_table = dynamodb.Table(USERS_TABLE)
        user_response = users_table.get_item(
            Key={'userId': user_id}
        )
        
        if 'Item' not in user_response:
            return {
                'statusCode': 404,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'POST, GET, PUT, DELETE, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With'
                },
                'body': json.dumps({
                    'error': 'User not found',
                    'success': False
                })
            }
        
        user = user_response['Item']
        
        # More flexible user type checking - accept franchise, admin, or if userType is missing but user exists
        user_type = user.get('userType', '').lower()
        if user_type not in ['franchise', 'admin', '']:
            return {
                'statusCode': 403,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'POST, GET, PUT, DELETE, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With'
                },
                'body': json.dumps({
                    'error': f'User is not authorized as franchise operator. User type: {user_type}',
                    'success': False,
                    'debug': {
                        'userId': franchise_id,
                        'userType': user_type,
                        'userName': user.get('firstName', '') + ' ' + user.get('lastName', '')
                    }
                })
            }
        
        # Get thread information using correct schema
        message_logs_table = dynamodb.Table(MESSAGE_LOGS_TABLE)
        
        
        # Generate response message ID and timestamps
        message_id = str(uuid.uuid4())
        timestamp_iso = datetime.now(timezone.utc).isoformat()
        
        # Log franchise response using correct schema
        message_logs_table.put_item(
            Item={
                'messageThreadId': thread_id,  # Primary Key
                'timestamp': timestamp_iso,   # Sort Key
                'messageId': message_id,
                'bookingReference': booking_reference,
                'customerId': customer_id,
                'userId': user_id,  # Franchise user
                'franchiseId': franchise_id,
                'messageType': 'franchise_response',
                'messageContent': response_message,
                'resolutionStatus': resolution_status,
                'status': 'sent',
                'ttl': int((datetime.now(timezone.utc).timestamp() + (30 * 24 * 60 * 60)))  # 30 days TTL
            }
        )
        
        # Update thread status if resolved
        # if resolution_status == 'resolved':
        #     resolution_timestamp = timestamp_number + 1  # Ensure unique timestamp
        #     resolution_id = f"{response_id}_resolution"
            
        #     # Log resolution
        #     message_logs_table.put_item(
        #         Item={
        #             'messageThreadId': thread_id,  # Primary Key
        #             'timestamp': resolution_timestamp,   # Sort Key
        #             'messageId': resolution_id,
        #             'bookingReference': booking_reference,
        #             'customerId': customer_id,
        #             'userId': franchise_id,  # Franchise user for GSI
        #             'franchiseId': franchise_id,
        #             'messageType': 'resolution',
        #             'messageContent': f"Issue resolved by {user.get('firstName', 'Franchise')} {user.get('lastName', 'Operator')}",
        #             'resolutionStatus': 'resolved',
        #             'status': 'completed',
        #             'timestampISO': timestamp_iso,
        #             'resolutionDetails': {
        #                 'resolvedBy': franchise_id,
        #                 'resolvedAt': timestamp_iso,
        #                 'resolutionMethod': 'franchise_response'
        #             },
        #             'ttl': int((datetime.now(timezone.utc).timestamp() + (30 * 24 * 60 * 60)))  # 30 days TTL
        #         }
        #     )
        
        
        # message_logs_table.put_item(
        #     Item={
        #         'messageThreadId': thread_id,  # Primary Key
        #         'timestamp': notification_timestamp,   # Sort Key
        #         'messageId': notification_id,
        #         'bookingReference': booking_reference,
        #         'customerId': customer_id,
        #         'userId': customer_id,  # Customer user for GSI
        #         'franchiseId': franchise_id,
        #         'messageType': 'customer_notification',
        #         'messageContent': f"Response received for your concern - Status: {resolution_status}",
        #         'status': 'notification_pending',
        #         'timestampISO': timestamp_iso,
        #         'notificationDetails': {
        #             'notificationType': 'response',
        #             'recipient': customer_id,
        #             'method': 'email',
        #             'status': resolution_status
        #         },
        #         'ttl': int((datetime.now(timezone.utc).timestamp() + (30 * 24 * 60 * 60)))  # 30 days TTL
        #     }
        # )
        
        
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'POST, GET, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With'
            },
            'body': json.dumps({
                'success': True,
                'message': 'Response sent successfully',
                'data': {
                    'threadId': thread_id,
                    'resolutionStatus': resolution_status,
                    'timestamp': timestamp_iso
                }
            })
        }
        
    except Exception as e:
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'POST, GET, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With'
            },
            'body': json.dumps({
                'error': 'Internal server error',
                'success': False
            })
        }
