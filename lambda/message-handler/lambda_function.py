import json
import boto3
import os
import logging
from datetime import datetime, timezone
from decimal import Decimal
from boto3.dynamodb.conditions import Key, Attr

# Configure logging
logger = logging.getLogger()
logger.setLevel(os.environ.get('LOG_LEVEL', 'INFO'))

# Initialize AWS clients
dynamodb = boto3.resource('dynamodb')

# Environment variables
MESSAGE_LOGS_TABLE = os.environ.get('MESSAGE_LOGS_TABLE')
USERS_TABLE = os.environ.get('USERS_TABLE')

class DecimalEncoder(json.JSONEncoder):
    def default(self, obj):
        if isinstance(obj, Decimal):
            return float(obj)
        return super(DecimalEncoder, self).default(obj)

def lambda_handler(event, context):
    """
    UPDATED: Lambda function to handle message history retrieval with optimized GSI usage
    Supports:
    - GET /messages/history?userId={userId}&userType={customer|franchise}
    """
    
    request_id = context.aws_request_id if context else str(datetime.now().timestamp())
    
    logger.info(f"[{request_id}] === MESSAGE HANDLER START ===")
    logger.info(f"[{request_id}] Event: {json.dumps(event, default=str)}")
    
    try:
        # Handle CORS preflight
        if event.get('httpMethod') == 'OPTIONS':
            return {
                'statusCode': 200,
                'headers': {
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
                },
                'body': json.dumps({'message': 'CORS preflight successful'})
            }
        
        # Parse query parameters
        query_params = event.get('queryStringParameters') or {}
        path_parameters = event.get('pathParameters') or {}
        
        user_id = query_params.get('userId')
        user_type = query_params.get('userType', 'customer')
        
        logger.info(f"[{request_id}] Query params - userId: {user_id}, userType: {user_type}")
        
        if not MESSAGE_LOGS_TABLE:
            raise Exception("MESSAGE_LOGS_TABLE environment variable not set")
        
        message_logs_table = dynamodb.Table(MESSAGE_LOGS_TABLE)
        

        messages = get_user_messages_optimized(message_logs_table, user_id, user_type, request_id)
        
        logger.info(f"[{request_id}] Retrieved {len(messages)} messages")
        
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps({
                'success': True,
                'messages': messages,
                'count': len(messages),
                'timestamp': datetime.now(timezone.utc).isoformat()
            }, cls=DecimalEncoder)
        }
        
    except Exception as e:
        logger.error(f"[{request_id}] Error: {str(e)}")
        logger.error(f"[{request_id}] Exception type: {type(e).__name__}", exc_info=True)
        
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps({
                'error': 'Internal server error',
                'success': False,
                'details': str(e) if os.environ.get('ENVIRONMENT') == 'development' else 'Contact support'
            })
        }

def get_thread_messages(table, thread_id, request_id):
    """Get all messages for a specific thread - unchanged, works with primary key"""
    try:
        logger.info(f"[{request_id}] Querying thread: {thread_id}")
        
        response = table.query(
            KeyConditionExpression='messageThreadId = :threadId',
            ExpressionAttributeValues={
                ':threadId': thread_id
            },
            ScanIndexForward=True  # Sort by timestamp ascending
        )
        
        messages = []
        for item in response.get('Items', []):
            messages.append(format_message(item))
        
        return messages
        
    except Exception as e:
        logger.error(f"[{request_id}] Error querying thread {thread_id}: {str(e)}")
        return []

def get_user_messages_optimized(table, user_id, user_type, request_id):

    try:
        logger.info(f"[{request_id}] Querying messages for user: {user_id}, type: {user_type}")
        
        messages = []

        if user_type.lower() == 'franchise':
            logger.info(f"[{request_id} Trying FranchiseMessageThreads GSI")
            response = table.query(
                IndexName='FranchiseMessageThreads',
                KeyConditionExpression=Key('userId').eq(user_id),
                Limit=10
            )
            if 'Items' in response:
                messages.extend(response.get('Items',[]))
                logger.info(f"[{request_id} Found Data")

        else:
            try:
                logger.info(f"[{request_id}] Trying UserMessageThreads GSI")
                response = table.query(
                    IndexName='UserMessageThreads',
                    KeyConditionExpression=Key('customerId').eq(user_id),
                    Limit=100  # Reasonable limit for UI
                )
                messages.extend(response.get('Items', []))
                logger.info(f"[{request_id}] Found {len(messages)} messages via UserMessageThreads GSI")
            except Exception as gsi_error:
                logger.warning(f"[{request_id}] UserMessageThreads GSI failed: {str(gsi_error)}")
        
        return messages
        
    except Exception as e:
        logger.error(f"[{request_id}] Error in get_user_messages_optimized: {str(e)}")
        return []



def format_message(item):
    """Format DynamoDB item for API response with enhanced data"""
    formatted = {
        'messageThreadId': item.get('messageThreadId'),
        'timestamp': item.get('timestamp'),
        'messageId': item.get('messageId'),
        'messageType': item.get('messageType'),
        'messageContent': item.get('messageContent'),
        'customerId': item.get('customerId'),
        'userId': item.get('userId'),
        'franchiseId': item.get('franchiseId'),
        'bookingReference': item.get('bookingReference'),
        'priority': item.get('priority'),
        'status': item.get('status'),
        'resolutionStatus': item.get('resolutionStatus')
    }
    
    return formatted
