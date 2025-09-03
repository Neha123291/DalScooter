import json
import boto3
import uuid
import os
import hashlib
from datetime import datetime, timedelta
from botocore.exceptions import ClientError, NoCredentialsError

# Global variables for clients
dynamodb = None

def get_environment_config():
    """Get configuration from environment variables with fallbacks"""
    config = {
        'USERS_TABLE_NAME': os.environ.get('USERS_TABLE_NAME', 'DalScooter-Users'),
        'SESSIONS_TABLE_NAME': os.environ.get('SESSIONS_TABLE_NAME', 'DalScooter-AuthSessions'),
        'AWS_REGION': os.environ.get('AWS_REGION', 'us-east-1')
    }
    return config

def init_aws_clients():
    """Initialize AWS clients with error handling"""
    global dynamodb
    
    if dynamodb is not None:
        return True, "Clients already initialized"
    
    try:
        config = boto3.session.Config(
            retries={'max_attempts': 3, 'mode': 'adaptive'},
            region_name=get_environment_config()['AWS_REGION']
        )
        
        dynamodb = boto3.resource('dynamodb', config=config)
        
        return True, "AWS clients initialized successfully"
        
    except NoCredentialsError as e:
        return False, f"AWS credentials not found: {str(e)}"
    except Exception as e:
        return False, f"AWS client initialization failed: {str(e)}"

def validate_session(session_id):
    """Validate and retrieve session from DynamoDB"""
    try:
        config = get_environment_config()
        table_name = config['SESSIONS_TABLE_NAME']
        
        if not dynamodb:
            raise Exception("DynamoDB client not initialized")
        
        sessions_table = dynamodb.Table(table_name)
        
        response = sessions_table.get_item(
            Key={'sessionId': session_id},
            ConsistentRead=True
        )
        
        if 'Item' not in response:
            return False, None, "Invalid session. Please start authentication from the beginning."
        
        session = response['Item']
        
        # Check if session is expired
        current_time = datetime.utcnow().timestamp()
        if current_time > session['expiresAt']:
            return False, None, "Session has expired. Please start authentication from the beginning."
        
        # Check if factor 1 is complete
        if not session.get('factor1Complete', False):
            return False, None, "Factor 1 authentication not completed. Please start from the beginning."
        
        # Check if factor 2 is already complete
        if session.get('factor2Complete', False):
            return False, None, "Factor 2 already completed. Please proceed to factor 3."
        return True, session, "Session validated successfully"
        
    except Exception as e:
        return False, None, f"Session validation error: {str(e)}"

def get_user_security_info(user_id):
    """Get user's security question and hashed answer from DynamoDB using userId"""
    try:
        config = get_environment_config()
        table_name = config['USERS_TABLE_NAME']
        
        if not dynamodb:
            raise Exception("DynamoDB client not initialized")
        
        users_table = dynamodb.Table(table_name)
        
        response = users_table.get_item(
            Key={'userId': user_id},  # Query by userId (primary key)
            ConsistentRead=True
        )
        
        if 'Item' not in response:
            return False, None, None, "User not found"
        
        user = response['Item']
        security_question = user.get('securityQuestion')
        security_answer_hash = user.get('securityAnswer')
        
        if not security_question or not security_answer_hash:
            return False, None, None, "Security information not configured"
        return True, security_question, security_answer_hash, "Security info retrieved"
        
    except Exception as e:
        return False, None, None, f"Error retrieving security info: {str(e)}"

def verify_security_answer(provided_answer, stored_hash):
    """Verify the provided security answer against stored hash"""
    try:
        # Hash the provided answer in the same way as during registration
        provided_hash = hashlib.sha256(provided_answer.lower().strip().encode()).hexdigest()
        
        if provided_hash == stored_hash:
            return True, "Security answer correct"
        else:
            return False, "Security answer is incorrect"
            
    except Exception as e:
        return False, f"Verification error: {str(e)}"

def update_session_factor2(session_id):
    """Update session to mark factor 2 as complete"""
    try:
        config = get_environment_config()
        table_name = config['SESSIONS_TABLE_NAME']
        
        if not dynamodb:
            raise Exception("DynamoDB client not initialized")
        
        sessions_table = dynamodb.Table(table_name)
        
        # Update session to mark factor2 as complete
        sessions_table.update_item(
            Key={'sessionId': session_id},
            UpdateExpression='SET factor2Complete = :val, lastModified = :timestamp',
            ExpressionAttributeValues={
                ':val': True,
                ':timestamp': datetime.utcnow().isoformat()
            }
        )
        
        return True, "Session updated successfully"
        
    except Exception as e:
        return False, f"Session update failed: {str(e)}"

def lambda_handler(event, context):
    # Request ID for tracking
    request_id = context.aws_request_id if context else str(uuid.uuid4())
    
    # CORS headers for all responses
    cors_headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS,PUT,DELETE',
        'Content-Type': 'application/json'
    }
    
    try:
        # Handle OPTIONS request for CORS preflight
        if event.get('httpMethod') == 'OPTIONS':
            return {
                'statusCode': 200,
                'headers': cors_headers,
                'body': json.dumps({'message': 'CORS preflight successful'})
            }
        
        # Validate HTTP method
        if event.get('httpMethod') != 'POST':
            raise ValueError(f"Invalid HTTP method: {event.get('httpMethod')}. Only POST is allowed.")
        
        # Parse request body
        body = event.get('body')
        if not body:
            raise ValueError('Request body is required')
        
        try:
            if isinstance(body, str):
                parsed_body = json.loads(body)
            else:
                parsed_body = body
        except json.JSONDecodeError as e:
            raise ValueError(f'Invalid JSON in request body: {str(e)}')
        
        # Validate required fields
        if 'sessionId' not in parsed_body or 'securityAnswer' not in parsed_body:
            raise ValueError('Missing required fields: sessionId and securityAnswer')
        
        session_id = parsed_body['sessionId'].strip()
        security_answer = parsed_body['securityAnswer'].strip()
        
        if not session_id or not security_answer:
            raise ValueError('SessionId and security answer cannot be empty')
        
        # Initialize AWS clients
        client_success, client_message = init_aws_clients()
        if not client_success:
            raise Exception(f"Failed to initialize AWS clients: {client_message}")
        
        # STEP 1: Validate session
        session_valid, session, session_message = validate_session(session_id)
        
        if not session_valid:
            raise ValueError(session_message)
        
        user_id = session['userId']
        
        # STEP 2: Get user's security information
        security_success, security_question, stored_hash, security_message = get_user_security_info(user_id)
        
        if not security_success:
            raise Exception(security_message)
        
        # STEP 3: Verify security answer
        answer_valid, answer_message = verify_security_answer(security_answer, stored_hash)
        
        if not answer_valid:
            raise ValueError(answer_message)
        
        # STEP 4: Update session to mark factor 2 as complete
        update_success, update_message = update_session_factor2(session_id)
        
        if not update_success:
            raise Exception(update_message)
        
        # Generate Caesar cipher clue for factor 3
        cipher_clue = "Decode this message with shift 3: ZHOFRPH"  # "WELCOME" shifted by 3
        
        # Prepare response
        response_data = {
            'message': 'Factor 2 authentication successful',
            'sessionId': session_id,
            'cipherClue': cipher_clue,
            'userId': user_id,
            'userType': session['userType'],
            'nextStep': 'factor3',
            'success': True,
            'requestId': request_id,
            'timestamp': datetime.utcnow().isoformat()
        }
        
        return {
            'statusCode': 200,
            'headers': cors_headers,
            'body': json.dumps(response_data)
        }
        
    except ValueError as ve:
        # Client errors (400/401)
        error_message = str(ve)
        
        return {
            'statusCode': 401,
            'headers': cors_headers,
            'body': json.dumps({
                'error': error_message,
                'success': False,
                'requestId': request_id,
                'timestamp': datetime.utcnow().isoformat()
            })
        }
        
    except Exception as e:
        # Server errors (500)
        error_message = str(e)

        
        return {
            'statusCode': 500,
            'headers': cors_headers,
            'body': json.dumps({
                'error': 'Internal server error occurred',
                'details': error_message,
                'success': False,
                'requestId': request_id,
                'timestamp': datetime.utcnow().isoformat()
            })
        }
    finally:
        # Factor 2 authentication completed
        pass
