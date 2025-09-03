import json
import boto3
import uuid
import os
import hashlib
from datetime import datetime, timedelta
from botocore.exceptions import ClientError, NoCredentialsError
from boto3.dynamodb.conditions import Key, Attr

# Global variables for clients
dynamodb = None
cognito = None
sns = None

def get_environment_config():
    """Get configuration from environment variables with fallbacks"""
    config = {
        'USERS_TABLE_NAME': os.environ.get('USERS_TABLE_NAME', 'DalScooter-Users'),
        'SESSIONS_TABLE_NAME': os.environ.get('SESSIONS_TABLE_NAME', 'DalScooter-AuthSessions'),
        'USER_POOL_ID': os.environ.get('USER_POOL_ID', 'us-east-1_JbetGR4Va'),
        'CLIENT_ID': os.environ.get('CLIENT_ID') or os.environ.get('USER_POOL_CLIENT_ID', '6iihmt19ho9u200thpj6l9ooa0'),
        'SNS_TOPIC_ARN': os.environ.get('SNS_TOPIC_ARN', 'arn:aws:sns:us-east-1:290780714848:dalscooter-customer-concerns'),  # Updated ARN
        'AWS_REGION': os.environ.get('AWS_REGION', 'us-east-1')
    }
    return config

def init_aws_clients():
    """Initialize AWS clients with error handling"""
    global dynamodb, cognito, sns
    
    if dynamodb is not None:
        return True, "Clients already initialized"
    
    try:
        config = boto3.session.Config(
            retries={'max_attempts': 3, 'mode': 'adaptive'},
            region_name=get_environment_config()['AWS_REGION']
        )
        
        dynamodb = boto3.resource('dynamodb', config=config)
        cognito = boto3.client('cognito-idp', config=config)
        sns = boto3.client('sns', config=config)
        
        return True, "AWS clients initialized successfully"
        
    except NoCredentialsError as e:
        return False, f"AWS credentials not found: {str(e)}"
    except Exception as e:
        return False, f"AWS client initialization failed: {str(e)}"

def validate_user_in_dynamodb(email):
    """Validate user exists in DynamoDB using EmailIndex GSI"""
    try:
        config = get_environment_config()
        table_name = config['USERS_TABLE_NAME']
        
        if not dynamodb:
            raise Exception("DynamoDB client not initialized")
        
        users_table = dynamodb.Table(table_name)
        
        # Query user from DynamoDB using EmailIndex GSI
        try:
            response = users_table.query(
                IndexName='EmailIndex',  # Use the GSI for email lookup
                KeyConditionExpression=Key('email').eq(email),
                ConsistentRead=False  # GSI queries are eventually consistent
            )
            
            if not response['Items']:
                return False, None, "User not found. Please register first."
            
            user = response['Items'][0]  # Get the first (should be only) user
            
            return True, user, "User validated successfully"
            
        except ClientError as e:
            error_code = e.response['Error']['Code']
            
            if error_code == 'ValidationException':
                return False, None, "Database query error. Please contact support."
            elif error_code == 'ResourceNotFoundException':
                return False, None, "Database table not found. Please contact support."
            else:
                return False, None, f"Database error: {error_code}"
            
    except Exception as e:
        return False, None, f"Validation error: {str(e)}"

def authenticate_with_cognito(email, password):
    """Enhanced Cognito authentication with multiple strategies"""
    try:
        config = get_environment_config()
        user_pool_id = config['USER_POOL_ID']
        client_id = config['CLIENT_ID']
        
        if not cognito:
            return False, None, "Authentication service not available"
        
        # Strategy 1: Try ADMIN_NO_SRP_AUTH first (most direct)
        try:
            auth_response = cognito.admin_initiate_auth(
                UserPoolId=user_pool_id,
                ClientId=client_id,
                AuthFlow='ADMIN_NO_SRP_AUTH',
                AuthParameters={
                    'USERNAME': email,
                    'PASSWORD': password
                }
            )
            
            if 'AuthenticationResult' in auth_response:
                cognito_tokens = auth_response['AuthenticationResult']
                return True, cognito_tokens, "Cognito authentication successful"
            
        except ClientError as e:
            error_code = e.response['Error']['Code']
            
            # Handle specific error cases
            if error_code == 'NotAuthorizedException':
                error_msg = e.response['Error'].get('Message', '')
                if 'Password attempts exceeded' in error_msg:
                    return False, None, "Account temporarily locked due to too many failed attempts. Please try again later."
                elif 'Incorrect username or password' in error_msg or 'authentication failed' in error_msg.lower():
                    return False, None, "Invalid email or password. Please check your credentials and try again."
                else:
                    return False, None, "Invalid email or password"
            elif error_code == 'UserNotConfirmedException':
                # Try to confirm the user automatically
                try:
                    cognito.admin_confirm_sign_up(
                        UserPoolId=user_pool_id,
                        Username=email
                    )
                    
                    # Retry authentication after confirmation
                    auth_response = cognito.admin_initiate_auth(
                        UserPoolId=user_pool_id,
                        ClientId=client_id,
                        AuthFlow='ADMIN_NO_SRP_AUTH',
                        AuthParameters={
                            'USERNAME': email,
                            'PASSWORD': password
                        }
                    )
                    
                    if 'AuthenticationResult' in auth_response:
                        cognito_tokens = auth_response['AuthenticationResult']
                        return True, cognito_tokens, "Cognito authentication successful"
                    
                except Exception as confirm_error:
                    pass
                
                return False, None, "User account needs to be confirmed. Please contact support."
            elif error_code == 'UserNotFoundException':
                # User doesn't exist in Cognito but exists in DynamoDB
                return False, None, "Authentication system inconsistency. Please contact support or try registering again."
            elif error_code == 'TooManyRequestsException':
                return False, None, "Too many requests. Please wait a moment and try again."
            else:
                return False, None, f"Authentication failed: {error_code}"
        
        # Strategy 2: If user exists in DynamoDB but not in Cognito, suggest re-registration
        return False, None, "Authentication system issue. Please try registering again or contact support."
        
    except Exception as e:
        return False, None, f"Authentication service error: {str(e)}"

def create_auth_session(user, cognito_tokens):
    """Create authentication session in DynamoDB with userId reference"""
    try:
        config = get_environment_config()
        table_name = config['SESSIONS_TABLE_NAME']
        
        if not dynamodb:
            raise Exception("DynamoDB client not initialized")
        
        sessions_table = dynamodb.Table(table_name)
        
        # Generate session
        session_id = str(uuid.uuid4())
        expiry_time = datetime.utcnow() + timedelta(minutes=15)
        
        session_item = {
            'sessionId': session_id,
            'userId': user['userId'],  # Use userId instead of email
            'email': user['email'],  # Keep email for backward compatibility
            'userType': user['userType'],
            'firstName': user.get('firstName', ''),
            'lastName': user.get('lastName', ''),
            'factor1Complete': True,
            'factor2Complete': False,
            'factor3Complete': False,
            'cognitoTokens': cognito_tokens,
            'expiresAt': int(expiry_time.timestamp()),
            'createdAt': datetime.utcnow().isoformat()
        }
        
        sessions_table.put_item(Item=session_item)
        
        return session_id, user['securityQuestion']
        
    except Exception as e:
        raise Exception(f"Failed to create authentication session: {str(e)}")

def send_login_notification(user):
    """Send login notification via SNS (optional)"""
    try:
        config = get_environment_config()
        topic_arn = config['SNS_TOPIC_ARN']
        
        if not sns:
            return False, "SNS client not initialized"
        
        full_name = f"{user.get('firstName', '')} {user.get('lastName', '')}".strip()
        if not full_name:
            full_name = user['email']
        
        message = f"""
Login Alert - DALScooter

User ID: {user['userId']}
User: {full_name}
Email: {user['email']}
User Type: {user['userType'].title()}
Login Time: {datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')} UTC

This is an automated notification from DALScooter security system.
        """.strip()
        
        sns.publish(
            TopicArn=topic_arn,
            Subject='DALScooter Login Alert',
            Message=message,
            MessageAttributes={
                'userId': {
                    'DataType': 'String',
                    'StringValue': user['userId']
                },
                'email': {
                    'DataType': 'String',
                    'StringValue': user['email']
                },
                'userType': {
                    'DataType': 'String',
                    'StringValue': user['userType']
                }
            }
        )
        
        return True, "Notification sent"
        
    except Exception as e:
        return False, f"Notification failed: {str(e)}"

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
        if 'email' not in parsed_body or 'password' not in parsed_body:
            raise ValueError('Missing required fields: email and password')
        
        email = parsed_body['email'].strip().lower()
        password = parsed_body['password']
        
        if not email or not password:
            raise ValueError('Email and password cannot be empty')
        

        
        # Initialize AWS clients
        client_success, client_message = init_aws_clients()
        if not client_success:
            raise Exception(f"Failed to initialize AWS clients: {client_message}")
        
        # STEP 1: Validate user exists in DynamoDB using EmailIndex
        user_valid, user, validation_message = validate_user_in_dynamodb(email)
        
        if not user_valid:
            raise ValueError(validation_message)
        
        # STEP 2: CRITICAL - Validate password with Cognito
        cognito_success, cognito_tokens, cognito_message = authenticate_with_cognito(email, password)
        
        if not cognito_success:
            raise ValueError(cognito_message)
        
        # STEP 3: Create authentication session
        session_id, security_question = create_auth_session(user, cognito_tokens)
        
        # STEP 4: Send login notification (optional)
        notification_success, notification_message = send_login_notification(user)
        
        # Prepare response
        response_data = {
            'message': 'Factor 1 authentication successful',
            'sessionId': session_id,
            'securityQuestion': security_question,
            'userId': user['userId'],  # Include userId in response
            'userType': user['userType'],
            'nextStep': 'factor2',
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
        # Authentication process completed
        pass
