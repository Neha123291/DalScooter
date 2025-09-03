import json
import os
import boto3
from datetime import datetime
import uuid
from datetime import timezone

dynamodb = boto3.resource("dynamodb")
FEEDBACK_TABLE = os.environ.get("FEEDBACK_TABLE", "DalScooter-Feedback")
feedbackTable = dynamodb.Table(FEEDBACK_TABLE)

def generateResponse(message, statusCode=200, body=None):
    return {
        'statusCode': statusCode,
        'headers': {
            'Content-Type': 'application/json',
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Headers": "*",
            "Access-Control-Allow-Methods": "GET,POST,OPTIONS"
        },
        'body': json.dumps({'message': message, 'data': body})
    }

def lambda_handler(event, context):
    try:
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
        
        data = json.loads(event.get('body', '{}'))
        # Read the feedback data from the request body and put it into DynamoDB
        userId = data.get('userId')
        franchiseId = data.get('franchiseId')
        comment = data.get('comment')
        rating = data.get('rating')
        bikeType = data.get('bikeType')

        feedbackId = str(uuid.uuid4())
        # Timestamp in ISO 8601 format
        timestamp = datetime.now(timezone.utc).isoformat()

        feedbackTable.put_item(
            Item={
                'feedbackId': feedbackId,
                'userId': userId,
                'franchiseId': franchiseId,
                'comment': comment,
                'rating': rating,
                'timestamp': timestamp,
                'bikeType': bikeType
            }
        )

        return generateResponse("Feedback submitted successfully", 200, {"feedbackId": feedbackId})



    except Exception as e:
        print(f"Error processing feedback submission: {e}")
        return generateResponse("Internal Server Error", 500)