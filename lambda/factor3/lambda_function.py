import json
import boto3
import random
import os
from datetime import datetime, timezone, timedelta
import logging

# Configure logging
logger = logging.getLogger()
logger.setLevel(logging.INFO)

dynamodb = boto3.resource('dynamodb')
sns = boto3.client('sns')

# Get table names from environment variables
SESSIONS_TABLE_NAME = os.environ.get('SESSIONS_TABLE_NAME', 'DalScooter-AuthSessions')
sessions_table = dynamodb.Table(SESSIONS_TABLE_NAME)

LOGIN_STATS_TABLE_NAME = os.environ.get('LOGIN_STATS_TABLE_NAME', 'DalScooter-LoginStats')
login_stats_table = dynamodb.Table(LOGIN_STATS_TABLE_NAME)

def caesar_cipher_encode(text, shift):
    """Encode text using Caesar cipher"""
    result = ""
    for char in text:
        if char.isalpha():
            ascii_offset = 65 if char.isupper() else 97
            result += chr((ord(char) - ascii_offset + shift) % 26 + ascii_offset)
        else:
            result += char
    return result

def caesar_cipher_decode(text, shift):
    """Decode text using Caesar cipher (reverse the encoding)"""
    result = ""
    for char in text:
        if char.isalpha():
            ascii_offset = 65 if char.isupper() else 97
            result += chr((ord(char) - ascii_offset - shift) % 26 + ascii_offset)
        else:
            result += char
    return result

def generate_cipher_challenge():
    """Generate a random Caesar cipher challenge"""
    words = ["HELLO", "WORLD", "SECURE", "ACCESS", "LOGIN", "CRYPTO", "CIPHER", "WELCOME", "DALSCOOTER", "BIKE", "ELECTRIC", "SCOOTER", "RENTAL", "FRANCHISE"]
    original_word = random.choice(words)
    shift = random.randint(1, 25)
    encoded_word = caesar_cipher_encode(original_word, shift)
    return {
        'original': original_word,
        'encoded': encoded_word,
        'shift': shift
    }

def update_login_stats():
    # First check if any record with current data & time exists
    now = datetime.now(timezone.utc)
    date_str = now.strftime('%Y-%m-%d')
    time_str = now.strftime('%H')
    weekday_str = now.strftime('%A')

    response = login_stats_table.get_item(
        Key={
            'date': date_str,
            'time': time_str
        }
    )

    if 'Item' in response:
        # If it exists, increment the count
        login_stats_table.update_item(
            Key={
                'date': date_str,
                'time': time_str
            },
            UpdateExpression='SET #c = if_not_exists(#c, :start) + :inc',
            ExpressionAttributeNames={
                '#c': 'count'
            },
            ExpressionAttributeValues={
                ':inc': 1,
                ':start': 0
            }
        )

    else:
        # If it doesn't exist, create a new record
        login_stats_table.put_item(
            Item={
                'date': date_str,
                'time': time_str,
                'count': 1,
                'weekday': weekday_str,
                'expiresAt': int((now + timedelta(days=2)).timestamp()) # Set TTL for 2 days
            }
        )

def lambda_handler(event, context):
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
        
        # Parse request body
        try:
            if isinstance(event.get('body'), str):
                body = json.loads(event['body'])
            else:
                body = event.get('body', {})
        except json.JSONDecodeError as e:
            raise Exception('Invalid JSON in request body')
        
        # Get environment variables with fallbacks
        SNS_TOPIC_ARN = os.environ.get('SNS_TOPIC_ARN', 'arn:aws:sns:us-east-1:263445548989:dalscooter-notifications')
        
        # Check if this is a request to generate a new cipher challenge
        if 'generateChallenge' in body and body['generateChallenge']:
            if 'sessionId' not in body:
                raise Exception('Missing required field: sessionId')
            
            session_id = body['sessionId']
            
            # Verify session exists and previous factors completed
            session_response = sessions_table.get_item(Key={'sessionId': session_id})
            if 'Item' not in session_response:
                raise Exception('Invalid session')
            
            session = session_response['Item']
            if not (session.get('factor1Complete', False) and session.get('factor2Complete', False)):
                raise Exception('Previous factors not completed')
            
            # Generate new cipher challenge
            challenge = generate_cipher_challenge()
            
            # Store challenge in session with timestamp
            current_time = datetime.now(timezone.utc).isoformat()
            sessions_table.update_item(
                Key={'sessionId': session_id},
                UpdateExpression='SET cipherChallenge = :challenge, challengeGeneratedAt = :timestamp',
                ExpressionAttributeValues={
                    ':challenge': challenge,
                    ':timestamp': current_time
                }
            )
            
            return {
                'statusCode': 200,
                'headers': cors_headers,
                'body': json.dumps({
                    'encodedWord': challenge['encoded'],
                    'shift': challenge['shift'],
                    'hint': f'Shift the letters by {challenge["shift"]} positions backward in the alphabet',
                    'success': True
                })
            }
        
        # Standard cipher verification flow
        if 'sessionId' not in body or 'cipherText' not in body:
            raise Exception('Missing required fields: sessionId and cipherText')
        
        session_id = body['sessionId']
        user_decoded_text = body['cipherText'].upper().strip()
        
        # Get session
        session_response = sessions_table.get_item(Key={'sessionId': session_id})
        if 'Item' not in session_response:
            raise Exception('Invalid session')
        
        session = session_response['Item']
        if not (session.get('factor1Complete', False) and session.get('factor2Complete', False)):
            raise Exception('Previous factors not completed')
        
        # Check if we have a stored cipher challenge
        if 'cipherChallenge' in session:
            # Dynamic cipher challenge
            challenge = session['cipherChallenge']
            expected_decoded = challenge['original']
        else:
            # Fallback to static challenge for backward compatibility
            expected_encoded = "ZHOFRPH"
            expected_shift = 3
            expected_decoded = caesar_cipher_decode(expected_encoded, expected_shift)
        
        # Check if user's answer matches the expected decoded result
        if user_decoded_text == expected_decoded:
            # Mark factor 3 complete with timestamp
            current_time = datetime.now(timezone.utc).isoformat()
            sessions_table.update_item(
                Key={'sessionId': session_id},
                UpdateExpression='SET factor3Complete = :val, completedAt = :timestamp',
                ExpressionAttributeValues={
                    ':val': True,
                    ':timestamp': current_time
                }
            )

            # Get user's userId from email
            usersTable = dynamodb.Table(os.environ.get('USERS_TABLE_NAME', 'DalScooter-Users'))
            res = usersTable.query(
                IndexName='EmailIndex', 
                KeyConditionExpression=boto3.dynamodb.conditions.Key('email').eq(session['email'])
            )
            userId = ""
            if 'Items' not in res or len(res['Items']) == 0:
                raise Exception('User not found for email: ' + session['email'])
            else:
                userId = res['Items'][0]['userId']
                
            
            # Send login success notification (optional)
            try:
                sns.publish(
                    TopicArn=SNS_TOPIC_ARN,
                    Subject='DALScooter Login Successful',
                    Message=f'Successful 3-factor authentication completed for {session["email"]}. Welcome to DALScooter!',
                    MessageAttributes={
                        'email': {
                            'DataType': 'String',
                            'StringValue': session['email']
                        },
                        'userType': {
                            'DataType': 'String',
                            'StringValue': session.get('userType', 'customer')
                        }
                    }
                )
            except Exception as notification_error:
                pass
            
            # Log login success.
            update_login_stats()

            response = {
                    'userId': userId,
                    'message': 'Authentication successful',
                    'authToken': session['cognitoTokens']['AccessToken'],
                    'idToken': session['cognitoTokens']['IdToken'],
                    'userType': session.get('userType', 'customer'),
                    'userId': session.get('userId', session['email']),  # Include userId
                    'email': session['email'],
                    'success': True
                }
            
            if session.get('userType', "customer").lower() == "franchise":
                response["franchiseId"] = res.get("franchiseId", "4aea5d5a-d3cd-4c8c-b29a-b9615ef1cb6e")

            print(response)
            return {
                'statusCode': 200,
                'headers': cors_headers,
                'body': json.dumps(response)
            }
        else:
            raise Exception(f'Incorrect cipher solution. Expected: {expected_decoded}, Got: {user_decoded_text}')
            
    except Exception as e:
        error_message = str(e)
        print(error_message)
        return {
            'statusCode': 401,
            'headers': cors_headers,
            'body': json.dumps({
                'error': error_message,
                'success': False
            })
        }
