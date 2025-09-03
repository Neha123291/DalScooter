import json
import boto3
import os
import uuid
from datetime import datetime, timezone

# Initialize AWS clients
sns_client = boto3.client('sns')
dynamodb = boto3.resource('dynamodb')

# Environment variables
MESSAGE_LOGS_TABLE = os.environ.get('MESSAGE_LOGS_TABLE')
BOOKINGS_TABLE = os.environ.get('BOOKINGS_TABLE')
SNS_TOPIC_ARN = os.environ.get('SNS_TOPIC_ARN')

def lambda_handler(event, context):
    """
    Lambda function to publish customer concerns to SNS topic
    Expected input:
    {
        "booking_reference": "string",
        "customer_id": "string", 
        "concern_message": "string",
        "priority": "low|medium|high"
    }
    """
    
    # Handle CORS preflight request
    if event.get('httpMethod') == 'OPTIONS':
        return {
            'statusCode': 200,
            'headers': {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token,Accept,Accept-Language,Content-Language,X-Requested-With',
                'Access-Control-Allow-Methods': 'GET,POST,OPTIONS,PUT,DELETE,HEAD,PATCH',
                'Access-Control-Max-Age': '86400',
                'Content-Type': 'application/json'
            },
            'body': json.dumps({'message': 'CORS preflight successful'})
        }
    
    try:
        # Parse request body
        if 'body' in event:
            body = json.loads(event['body']) if isinstance(event['body'], str) else event['body']
        else:
            body = event
            
        # Validate required fields
        required_fields = ['booking_reference', 'customer_id', 'concern_message']
        for field in required_fields:
            if not body.get(field):
                return {
                    'statusCode': 400,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                        'Access-Control-Allow-Methods': 'POST, OPTIONS',
                        'Access-Control-Allow-Headers': 'Content-Type, Authorization'
                    },
                    'body': json.dumps({
                        'error': f'Missing required field: {field}',
                        'success': False
                    })
                }
        
        # Extract data
        booking_reference = body['booking_reference']
        customer_id = body['customer_id']
        concern_message = body['concern_message']
        priority = body.get('priority', 'medium')
        
        
        # Validate booking reference exists
        
        bookings_table = dynamodb.Table(BOOKINGS_TABLE)
        booking_response = bookings_table.get_item(
            Key={'bookingId': booking_reference}
        )
        
        
        if 'Item' not in booking_response:
                return {
                    'statusCode': 404,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                        'Access-Control-Allow-Methods': 'POST, OPTIONS',
                        'Access-Control-Allow-Headers': 'Content-Type, Authorization'
                    },
                    'body': json.dumps({
                        'error': 'Booking reference not found. Please check your booking reference and try again.',
                        'success': False,
                        'bookingReference': booking_reference
                    })
                }
        
        booking = booking_response['Item']
        
        # Generate unique message ID
        message_id = str(uuid.uuid4())
        thread_id = f"concern_{booking_reference}_{message_id[:8]}"
        timestamp = datetime.now(timezone.utc).isoformat()
        
        # Prepare message data
        message_data = {
            'message_id': message_id,
            'booking_reference': booking_reference,
            'customer_id': customer_id,
            'concern_message': concern_message,
            'priority': priority,
            'timestamp': timestamp,
            'status': 'pending',
            'thread_id': thread_id,
            'franchise_id': booking.get('franchiseId', 'unknown')
        }
        
        # Publish to SNS topic
        sns_response = sns_client.publish(
            TopicArn=SNS_TOPIC_ARN,
            Message=json.dumps(message_data),
            Subject=f'Customer Concern - {priority.upper()} Priority',
            MessageAttributes={
                'priority': {
                    'DataType': 'String',
                    'StringValue': priority
                },
                'booking_reference': {
                    'DataType': 'String',
                    'StringValue': booking_reference
                },
                'message_type': {
                    'DataType': 'String',
                    'StringValue': 'customer_concern'
                }
            }
        )
        
        # Log the message in DynamoDB using correct schema
        message_logs_table = dynamodb.Table(MESSAGE_LOGS_TABLE)
        
        message_logs_table.put_item(
            Item={
                'messageThreadId': thread_id,  # Primary key
                'timestamp': timestamp,
                'messageId': message_id,
                'bookingReference': booking_reference,
                'customerId': customer_id,
                'userId': customer_id,  # Duplicate for GSI
                'franchiseId': booking.get('franchiseId', 'unknown'),
                'messageType': 'customer_concern',
                'messageContent': concern_message,
                'priority': priority,
                'status': 'published',
                'timestampISO': timestamp,
                'snsMessageId': sns_response['MessageId'],
                'ttl': int((datetime.now(timezone.utc).timestamp() + (30 * 24 * 60 * 60)))  # 30 days TTL
            }
        )
        
        
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization'
            },
            'body': json.dumps({
                'success': True,
                'message': 'Concern submitted successfully',
                'data': {
                    'message_id': message_id,
                    'thread_id': thread_id,
                    'status': 'published',
                    'timestamp': timestamp
                }
            })
        }
        
    except Exception as e:
        print(f"Error processing request: {str(e)}")
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization'
            },
            'body': json.dumps({
                'error': 'Internal server error',
                'success': False
            })
        }
