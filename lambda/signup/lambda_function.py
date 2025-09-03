import json
import boto3
import hashlib
import uuid
import os
import re
from datetime import datetime
from botocore.exceptions import ClientError, NoCredentialsError

# Global variables for clients - will be initialized lazily
dynamodb = None
cognito = None
sns = None

def get_environment_config():
    """Get configuration from environment variables with fallbacks"""
    config = {
        'USERS_TABLE_NAME': os.environ.get('USERS_TABLE_NAME', 'DalScooter-Users'),
        'USER_POOL_ID': os.environ.get('USER_POOL_ID', 'us-east-1_fQtRrRl6p'),
        'SNS_TOPIC_ARN': os.environ.get('SNS_TOPIC_ARN', 'arn:aws:sns:us-east-1:263445548989:dalscooter-notifications'),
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

def validate_email(email):
    """Validate email format"""
    if not email or len(email) < 5:
        return False
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None

def validate_password(password):
    """Validate password strength"""
    if not password:
        return False, "Password is required"
    
    if len(password) < 8:
        return False, "Password must be at least 8 characters long"
    
    # Optional strength checks - can be relaxed for testing
    checks = [
        (r'[a-z]', "lowercase letter"),
        (r'[A-Z]', "uppercase letter"), 
        (r'\d', "number")
    ]
    
    missing = []
    for pattern, description in checks:
        if not re.search(pattern, password):
            missing.append(description)
    
    if missing:
        return False, f"Password must contain at least one: {', '.join(missing)}"
    
    return True, "Password is valid"

def validate_phone(phone):
    """Validate phone number format"""
    if not phone:
        return False, "Phone number is required"
    
    # Remove all non-digit characters for validation
    digits_only = re.sub(r'\D', '', phone)
    
    # Check if it's a reasonable length (10-15 digits)
    if len(digits_only) < 10 or len(digits_only) > 15:
        return False, "Phone number must be between 10-15 digits"
    
    return True, "Phone number is valid"

def sanitize_input(data):
    """Sanitize and validate input data - Updated for frontend compatibility"""
    if not isinstance(data, dict):
        raise ValueError("Request body must be a JSON object")
    
    # Required fields (matching frontend form)
    required_fields = ['firstName', 'lastName', 'email', 'phone', 'password', 'confirmPassword', 'securityQuestion', 'securityAnswer']
    
    # Check for userType - this might come from frontend state
    if 'userType' not in data:
        data['userType'] = 'customer'  # Default value if not provided
    
    # Validate all required fields are present
    missing_fields = []
    for field in required_fields:
        if field not in data or not data[field] or (isinstance(data[field], str) and not data[field].strip()):
            missing_fields.append(field)
    
    if missing_fields:
        raise ValueError(f'Missing or empty required fields: {", ".join(missing_fields)}')
    
    # Check password confirmation
    if data['password'] != data['confirmPassword']:
        raise ValueError('Passwords do not match')
    
    # Sanitize and validate email
    email = data['email'].strip().lower()
    if not validate_email(email):
        raise ValueError('Invalid email format')
    
    # Validate password
    password = data['password']
    is_valid, message = validate_password(password)
    if not is_valid:
        raise ValueError(message)
    
    # Validate phone
    phone = data['phone'].strip()
    is_valid_phone, phone_message = validate_phone(phone)
    if not is_valid_phone:
        raise ValueError(phone_message)
    
    # Validate user type
    user_type = data['userType'].strip().lower()
    if user_type not in ['customer', 'franchise']:
        raise ValueError('Invalid user type. Must be either "customer" or "franchise"')
    
    # Handle security question mapping from frontend
    security_question_map = {
        'pet': 'What was the name of your first pet?',
        'school': 'What elementary school did you attend?',
        'city': 'In what city were you born?'
    }
    
    security_question = data['securityQuestion'].strip()
    if security_question in security_question_map:
        security_question = security_question_map[security_question]
    
    security_answer = data['securityAnswer'].strip()
    if len(security_answer) < 2:
        raise ValueError('Security answer must be at least 2 characters long')
    
    # Build sanitized user data
    sanitized_data = {
        'firstName': data['firstName'].strip(),
        'lastName': data['lastName'].strip(),
        'email': email,
        'phone': phone,
        'password': password,
        'userType': user_type,
        'securityQuestion': security_question,
        'securityAnswer': security_answer
    }
    
    # Add franchise name if user is franchise
    if user_type == 'franchise' and 'franchiseName' in data:
        sanitized_data['franchiseName'] = data['franchiseName'].strip()
    elif user_type == 'franchise':
        # Franchise name is required for franchise users
        raise ValueError('Franchise name is required for franchise accounts')
    
    return sanitized_data

def check_existing_user_by_email(email):
    """Check if user already exists by email using GSI"""
    try:
        config = get_environment_config()
        table_name = config['USERS_TABLE_NAME']
        
        if not dynamodb:
            raise Exception("DynamoDB client not initialized")
        
        users_table = dynamodb.Table(table_name)
        
        # Query the EmailIndex GSI to check if user exists
        
        response = users_table.query(
            IndexName='EmailIndex',
            KeyConditionExpression='email = :email',
            ExpressionAttributeValues={
                ':email': email
            },
            ConsistentRead=False  # GSI queries are eventually consistent
        )
        
        if response['Items']:
            return True, response['Items'][0]
        
        return False, None
        
    except Exception as e:

        # In case of error, assume user doesn't exist to allow registration
        return False, None

def store_user_in_dynamodb(user_data):
    """Store user in DynamoDB with userId as primary key"""
    try:
        config = get_environment_config()
        table_name = config['USERS_TABLE_NAME']
        
        if not dynamodb:
            raise Exception("DynamoDB client not initialized")
        
        users_table = dynamodb.Table(table_name)
        
        # Test table exists
        try:
            users_table.load()
        except ClientError as e:
            if e.response['Error']['Code'] == 'ResourceNotFoundException':
                raise Exception(f"DynamoDB table '{table_name}' does not exist. Please create it first.")
            else:
                raise Exception(f"Cannot access DynamoDB table '{table_name}': {e.response['Error']['Code']}")
        
        # Check if user already exists by email
        user_exists, existing_user = check_existing_user_by_email(user_data['email'])
        
        if user_exists:
            raise ValueError('An account with this email address already exists')
        
        # Generate unique userId
        user_id = str(uuid.uuid4())
        
        # Hash security answer
        hashed_answer = hashlib.sha256(user_data['securityAnswer'].lower().encode()).hexdigest()
        
        
        # Create user record with userId as primary key
        user_item = {
            'userId': user_id,  # Primary key
            'email': user_data['email'],  # Indexed for lookups
            'firstName': user_data['firstName'],
            'lastName': user_data['lastName'],
            'phone': user_data['phone'],
            'userType': user_data['userType'],
            'securityQuestion': user_data['securityQuestion'],
            'securityAnswer': hashed_answer,
            'createdAt': datetime.utcnow().isoformat(),
            'isActive': True,
            'lastModified': datetime.utcnow().isoformat(),
            'registrationId': str(uuid.uuid4())
        }
        
        # Add franchise name if applicable
        if user_data['userType'] == 'franchise' and 'franchiseName' in user_data:
            user_item['franchiseName'] = user_data['franchiseName']

            # Look through Franchise table to get franchiseId
            
            franchise_table = dynamodb.Table(os.environ.get("FRANCHISE_TABLE", "DalScooter-Franchises"))

            franchise_res = franchise_table.query(
                IndexName='FranchiseNameIndex',
                KeyConditionExpression=boto3.dynamodb.conditions.Key('franchiseName').eq(user_data['franchiseName'])
            )

            if franchise_res.get('Items'):
                user_item['franchiseId'] = franchise_res['Items'][0]['franchiseId']

        
        
        # Store user in DynamoDB
        users_table.put_item(
            Item=user_item,
            ConditionExpression='attribute_not_exists(userId)'  # Prevent overwrites
        )
        
        return True, "User stored successfully", user_id
        
    except ValueError:
        # Re-raise validation errors
        raise
    except ClientError as e:
        error_code = e.response['Error']['Code']
        if error_code == 'ConditionalCheckFailedException':
            raise ValueError('An account with this information already exists')
        else:
                raise Exception(f"Database error: {error_code} - {e.response['Error'].get('Message', 'Unknown error')}")
    except Exception as e:
        raise Exception(f"Database operation failed: {str(e)}")

def create_cognito_user(user_data):
    """Create user in Cognito with improved error handling and retry logic"""
    try:
        config = get_environment_config()
        user_pool_id = config['USER_POOL_ID']
        
        if not cognito:
            return False, "Cognito client not initialized"
        
        # Check if user already exists first
        try:
            cognito.admin_get_user(
                UserPoolId=user_pool_id,
                Username=user_data['email']
            )
            
            # Try to update password if user exists
            try:
                cognito.admin_set_user_password(
                    UserPoolId=user_pool_id,
                    Username=user_data['email'],
                    Password=user_data['password'],
                    Permanent=True
                )
            except Exception as pwd_error:
                pass
            
            return True, "Cognito user already exists and is available"
            
        except ClientError as get_error:
            if get_error.response['Error']['Code'] != 'UserNotFoundException':
                raise get_error
            # User doesn't exist, proceed with creation
        
        # Format phone number for Cognito
        phone_number = user_data['phone']
        if not phone_number.startswith('+'):
            phone_number = f"+1{phone_number.replace('-', '').replace(' ', '').replace('(', '').replace(')', '')}"
        
        # Create user in Cognito
        create_response = cognito.admin_create_user(
            UserPoolId=user_pool_id,
            Username=user_data['email'],
            UserAttributes=[
                {'Name': 'email', 'Value': user_data['email']},
                {'Name': 'email_verified', 'Value': 'true'},
                {'Name': 'given_name', 'Value': user_data['firstName']},
                {'Name': 'family_name', 'Value': user_data['lastName']},
                {'Name': 'phone_number', 'Value': phone_number}
            ],
            TemporaryPassword=user_data['password'],
            MessageAction='SUPPRESS'
        )
        
        # Wait a moment for user creation to complete
        import time
        time.sleep(1)
        
        # Set permanent password with retry logic
        max_retries = 3
        for attempt in range(max_retries):
            try:
                cognito.admin_set_user_password(
                    UserPoolId=user_pool_id,
                    Username=user_data['email'],
                    Password=user_data['password'],
                    Permanent=True
                )
                break
            except ClientError as pwd_error:
                if attempt == max_retries - 1:
                    raise pwd_error
                time.sleep(1)
        
        return True, "Cognito user created and ready for authentication"
        
    except ClientError as e:
        error_code = e.response['Error']['Code']
        if error_code == 'UsernameExistsException':
            return True, "User already exists in Cognito"
        elif error_code == 'ResourceNotFoundException':
            return False, f"User pool '{user_pool_id}' not found"
        else:
            return False, f"Cognito error: {error_code}"
    except Exception as e:
        return False, f"Cognito operation failed: {str(e)}"

def send_notification(user_data, user_id):
    """Send SNS notification (optional operation)"""
    try:
        config = get_environment_config()
        topic_arn = config['SNS_TOPIC_ARN']
        
        if not sns:
            return False, "SNS client not initialized"
        
        full_name = f"{user_data['firstName']} {user_data['lastName']}"
        franchise_info = f" for {user_data.get('franchiseName', 'N/A')}" if user_data['userType'] == 'franchise' else ""
        
        message = f"""
Welcome to DALScooter, {full_name}!

Your registration has been completed successfully.

Account Details:
- User ID: {user_id}
- Name: {full_name}
- Email: {user_data['email']}
- Phone: {user_data['phone']}
- User Type: {user_data['userType'].title()}{franchise_info}
- Registration Date: {datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')} UTC

You can now log in to your DALScooter account using your multi-factor authentication.

Thank you for choosing DALScooter!
        """.strip()
        
        sns.publish(
            TopicArn=topic_arn,
            Subject='DALScooter Registration Successful',
            Message=message,
            MessageAttributes={
                'userId': {
                    'DataType': 'String',
                    'StringValue': user_id
                },
                'email': {
                    'DataType': 'String',
                    'StringValue': user_data['email']
                },
                'userType': {
                    'DataType': 'String',
                    'StringValue': user_data['userType']
                },
                'fullName': {
                    'DataType': 'String',
                    'StringValue': full_name
                }
            }
        )
        
        return True, "Notification sent"
        
    except ClientError as e:
        return False, f"Notification failed: {e.response['Error']['Code']}"
    except Exception as e:
        return False, f"Notification failed: {str(e)}"

def lambda_handler(event, context):
    # Request ID for tracking
    request_id = context.aws_request_id if context else str(uuid.uuid4())
    
    # CORS headers
    cors_headers = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token",
        "Access-Control-Allow-Methods": "OPTIONS,POST"
    }
    
    try:
        # Handle OPTIONS request for CORS preflight
        if event.get('httpMethod') == 'OPTIONS':
            return {
                "statusCode": 200,
                "headers": cors_headers,
                "body": json.dumps({
                    "message": "CORS preflight successful",
                    "timestamp": datetime.utcnow().isoformat(),
                    "requestId": request_id
                })
            }
        
        # Validate HTTP method
        http_method = event.get('httpMethod')
        if http_method != 'POST':
            raise ValueError(f"Invalid HTTP method: {http_method}. Only POST is allowed.")
        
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
        

        
        # Initialize AWS clients
        client_success, client_message = init_aws_clients()
        if not client_success:
            raise Exception(f"Failed to initialize AWS clients: {client_message}")
        
        # Sanitize and validate input
        user_data = sanitize_input(parsed_body)
        
        # Store user in DynamoDB (required operation)
        store_success, store_message, user_id = store_user_in_dynamodb(user_data)
        
        # Optional operations - track success/failure but don't fail the request
        cognito_success, cognito_message = create_cognito_user(user_data)
        
        notification_success, notification_message = send_notification(user_data, user_id)
        
        # Prepare response
        response_data = {
            'message': 'User registered successfully',
            'userId': user_id,  # Include generated userId
            'email': user_data['email'],
            'fullName': f"{user_data['firstName']} {user_data['lastName']}",
            'userType': user_data['userType'],
            'success': True,
            'requestId': request_id,
            'timestamp': datetime.utcnow().isoformat(),
            'services': {
                'database': 'success',
                'cognito': 'success' if cognito_success else 'warning',
                'notification': 'success' if notification_success else 'warning'
            }
        }
        
        # Add warning messages if optional services failed
        warnings = []
        if not cognito_success:
            warnings.append(f"Cognito: {cognito_message}")
        if not notification_success:
            warnings.append(f"Notification: {notification_message}")
        
        if warnings:
            response_data['warnings'] = warnings
        
        return {
            "statusCode": 200,
            "headers": cors_headers,
            "body": json.dumps(response_data)
        }
        
    except ValueError as ve:
        # Client errors (400)
        error_message = str(ve)
        
        return {
            "statusCode": 400,
            "headers": cors_headers,
            "body": json.dumps({
                "error": error_message,
                "success": False,
                "requestId": request_id,
                "timestamp": datetime.utcnow().isoformat()
            })
        }
        
    except Exception as e:
        # Server errors (500)
        error_message = str(e)
        
        return {
            "statusCode": 500,
            "headers": cors_headers,
            "body": json.dumps({
                "error": "Internal server error occurred",
                "details": error_message,
                "success": False,
                "requestId": request_id,
                "timestamp": datetime.utcnow().isoformat()
            })
        }
    finally:
        # Cleanup completed
        pass

