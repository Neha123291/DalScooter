import json
import boto3
import os
import random
import logging
import time
from datetime import datetime, timezone
from botocore.exceptions import ClientError

# Configure logging
logger = logging.getLogger()
logger.setLevel(os.environ.get('LOG_LEVEL', 'INFO'))

# Initialize AWS clients
try:
    dynamodb = boto3.resource('dynamodb')
    dynamodb_client = boto3.client('dynamodb')
except Exception as e:
    logger.error(f"Failed to initialize DynamoDB clients: {str(e)}")
    raise

# Environment variables
MESSAGE_LOGS_TABLE = os.environ.get('MESSAGE_LOGS_TABLE')
USERS_TABLE = os.environ.get('USERS_TABLE')
BOOKINGS_TABLE = os.environ.get('BOOKINGS_TABLE')

def wait_for_table_active(table_name, max_retries=10):
    """Wait for DynamoDB table to be in ACTIVE state"""
    if not table_name:
        logger.error("Table name is None or empty")
        return False
        
    try:
        for attempt in range(max_retries):
            try:
                response = dynamodb_client.describe_table(TableName=table_name)
                table_status = response['Table']['TableStatus']
                
                if table_status == 'ACTIVE':
                    logger.info(f"Table {table_name} is ACTIVE")
                    return True
                elif table_status in ['CREATING', 'UPDATING']:
                    logger.info(f"Table {table_name} status: {table_status}, waiting... (attempt {attempt + 1}/{max_retries})")
                    time.sleep(min(30, 2 ** attempt))  # Exponential backoff up to 30 seconds
                else:
                    logger.error(f"Table {table_name} in unexpected state: {table_status}")
                    return False
                    
            except ClientError as e:
                error_code = e.response['Error']['Code']
                if error_code == 'ResourceNotFoundException':
                    logger.error(f"Table {table_name} does not exist")
                    return False
                else:
                    logger.error(f"Error checking table status: {str(e)}")
                    if attempt < max_retries - 1:
                        time.sleep(5)
                        continue
                    return False
        
        logger.error(f"Table {table_name} did not become ACTIVE after {max_retries} attempts")
        return False
        
    except Exception as e:
        logger.error(f"Unexpected error waiting for table {table_name}: {str(e)}")
        return False

def get_franchise_operator_with_fallback(franchiseId):
    """
    Get franchise operator with improved error handling and fallback
    """
    try:
        # Check if Users table is ready
        if not wait_for_table_active(USERS_TABLE, max_retries=3):
            logger.warning("Users table not ready, using fallback operator")
            return get_fallback_operator()
            
        users_table = dynamodb.Table(USERS_TABLE)
        
        # Try to query franchise operators using GSI with retry logic
        max_retries = 3
        for attempt in range(max_retries):
            try:
                response = users_table.query(
                    IndexName='UserFranchiseIndex',
                    KeyConditionExpression='franchiseId = :franchiseId',
                    ExpressionAttributeValues={':franchiseId': franchiseId},
                    Limit=10,  # Get more options for selection
                )
                
                franchise_operators = response.get('Items', [])
                
                if not franchise_operators:
                    logger.warning("No franchise operators found, using fallback")
                    return get_fallback_operator()
                
                # Select an active operator with better logic
                active_operators = [op for op in franchise_operators if op.get('isActive', True)]
                
                if active_operators:
                    # Simple round-robin selection could be implemented here
                    selected_operator = active_operators[0]  # For now, use first active
                    logger.info(f"Assigned to franchise operator: {selected_operator.get('userId', 'unknown')}")
                    return selected_operator
                else:
                    # If no active operators, use first one
                    selected_operator = franchise_operators[0]
                    logger.warning(f"No active operators found, using inactive operator: {selected_operator.get('userId', 'unknown')}")
                    return selected_operator
                    
            except ClientError as e:
                error_code = e.response['Error']['Code']
                if error_code in ['ResourceNotFoundException', 'ValidationException']:
                    logger.error(f"GSI query failed: {str(e)}")
                    return get_fallback_operator()
                elif attempt < max_retries - 1:
                    logger.warning(f"GSI query attempt {attempt + 1} failed, retrying: {str(e)}")
                    time.sleep(2 ** attempt)  # Exponential backoff
                    continue
                else:
                    logger.error(f"GSI query failed after {max_retries} attempts: {str(e)}")
                    return get_fallback_operator()
        
        return get_fallback_operator()
        
    except Exception as e:
        logger.error(f"Error getting franchise operator: {str(e)}")
        return get_fallback_operator()

def get_fallback_operator():
    """Return a default franchise operator"""
    return {
        'userId': 'default-franchise-001',
        'email': 'franchise@dalscooter.com',
        'firstName': 'Default',
        'lastName': 'Franchise',
        'userType': 'franchise',
        'isActive': True
    }


def process_single_message(sns_message, request_id):
    """Process a single customer concern message with enhanced error handling"""
    try:
        # Extract and validate message data
        message_id = sns_message.get('message_id')
        booking_reference = sns_message.get('booking_reference')
        customer_id = sns_message.get('customer_id')
        concern_message = sns_message.get('concern_message')
        thread_id = sns_message.get('thread_id')
        franchise_id = sns_message.get('franchise_id')
        timestamp = sns_message.get('timestamp')
        priority = sns_message.get('priority', 'medium')
        original_timestamp = sns_message.get('timestamp')
        
        # Validate required fields
        if not all([message_id, booking_reference, customer_id, concern_message]):
            raise ValueError(f"Missing required message fields. Got: message_id={message_id}, booking_reference={booking_reference}, customer_id={customer_id}, concern_message={'present' if concern_message else 'missing'}")
        
        logger.info(f"[{request_id}] Processing message {message_id} for booking {booking_reference}")
        
        # Wait for message logs table to be ready
        if not wait_for_table_active(MESSAGE_LOGS_TABLE, max_retries=5):
            raise Exception(f"Message logs table {MESSAGE_LOGS_TABLE} not ready for writes")
        
        # Get franchise operator
        franchise_operator = get_franchise_operator_with_fallback(franchise_id)
        assigned_to = franchise_operator.get('userId')

        # Update DynamoDB table.
        messageThreadsTable = dynamodb.Table(MESSAGE_LOGS_TABLE)

        print(f"ThreadId: {thread_id}. Timestamp: {timestamp}")

        res = messageThreadsTable.update_item(
            Key= { 'messageThreadId': thread_id, 'timestamp': timestamp },
            UpdateExpression= "SET userId = if_not_exists(userId, :userId)",
            ExpressionAttributeValues= {
                ':userId': assigned_to
            }
        )
        
        timestamp_iso = datetime.now(timezone.utc).isoformat()
        
        return {
            'messageId': message_id,
            'threadId': thread_id,
            'assignedTo': assigned_to,
            'status': 'processed',
            'timestamp': timestamp_iso
        }
        
    except Exception as e:
        logger.error(f"[{request_id}] Error processing message {sns_message.get('message_id', 'unknown')}: {str(e)}")
        raise

def lambda_handler(event, context):
    """Enhanced Lambda handler with better error handling and partial failure support"""
    
    request_id = context.aws_request_id if context else str(datetime.now().timestamp())
    logger.info(f"[{request_id}] Processing message batch - {len(event.get('Records', []))} records")
    
    try:
        processed_messages = []
        failed_messages = []
        batch_item_failures = []  # For SQS partial batch failure reporting
        
        # Process each SQS message
        for record in event.get('Records', []):
            record_id = record.get('receiptHandle', 'unknown')
            try:
                # Parse message - handle both SNS and direct SQS messages
                if 'Sns' in record:
                    # SNS message wrapped in SQS
                    sns_message = json.loads(record['Sns']['Message'])
                elif 'body' in record:
                    # Direct SQS message
                    body = record['body']
                    if isinstance(body, str):
                        sns_message = json.loads(body)
                    else:
                        sns_message = body
                else:
                    raise ValueError("Invalid record format - no SNS or body found")
                
                # Process the message
                result = process_single_message(sns_message, request_id)
                processed_messages.append(result)
                
                logger.info(f"[{request_id}] Successfully processed message: {result['messageId']}")
                
            except Exception as record_error:
                error_msg = str(record_error)
                logger.error(f"[{request_id}] Failed to process record: {error_msg}")
                
                # Add to failed messages list
                failed_messages.append({
                    'error': error_msg,
                    'recordId': record_id,
                    'messageId': record.get('body', {}).get('message_id', 'unknown')
                })
                
                # Add to batch failures for SQS partial failure handling
                if 'receiptHandle' in record:
                    batch_item_failures.append({
                        'itemIdentifier': record['receiptHandle']
                    })
                
                continue
        
        # Prepare response
        success_count = len(processed_messages)
        failure_count = len(failed_messages)
        
        logger.info(f"[{request_id}] Batch complete - Processed: {success_count}, Failed: {failure_count}")
        
        # Return response with partial failure information
        response = {
            'statusCode': 200 if failure_count == 0 else 206,  # 206 = Partial Success
            'body': json.dumps({
                'processedCount': success_count,
                'failedCount': failure_count,
                'processedMessages': processed_messages,
                'failedMessages': failed_messages,
                'timestamp': datetime.now(timezone.utc).isoformat(),
                'requestId': request_id
            })
        }
        
        # Add batchItemFailures for SQS partial failure handling
        if batch_item_failures:
            response['batchItemFailures'] = batch_item_failures
        
        return response
        
    except Exception as e:
        logger.error(f"[{request_id}] Critical error in lambda_handler: {str(e)}", exc_info=True)
        return {
            'statusCode': 500,
            'body': json.dumps({
                'error': 'Internal processing error',
                'requestId': request_id,
                'timestamp': datetime.now(timezone.utc).isoformat()
            }),
            # Return all records as failed in case of critical error
            'batchItemFailures': [{'itemIdentifier': record.get('receiptHandle')} for record in event.get('Records', []) if 'receiptHandle' in record]
        }
