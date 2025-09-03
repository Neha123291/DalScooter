import json
import os
import boto3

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
        
        # Get data from dynamoDB table.
        data = json.loads(event.get('body', '{}'))

        if not data or data.get('franchiseId') is None:
            return generateResponse("Invalid input: franchiseId is required", 400)
        franchiseId = data['franchiseId']
        # Scan the feedback table for the given franchiseId
        feedback_items = []

        res = feedbackTable.query(
            IndexName='FranchiseFeedbackIndex',
            KeyConditionExpression=boto3.dynamodb.conditions.Key('franchiseId').eq(franchiseId)
        )
        if 'Items' in res:

            for item in res['Items']:
                data = item
                data["rating"] = int(data["rating"])
                feedback_items.append(data)

        while 'LastEvaluatedKey' in res:
            res = feedbackTable.query(
                IndexName='FranchiseFeedbackIndex',
                KeyConditionExpression=boto3.dynamodb.conditions.Key('franchiseId').eq(franchiseId),
                ExclusiveStartKey=res['LastEvaluatedKey']
            )
            for item in res['Items']:
                data = item
                data["rating"] = int(data["rating"])
                feedback_items.append(data)

        if not feedback_items:
            return generateResponse("No feedback found for the given franchiseId", 200, [])
        # Return the feedback items
        return generateResponse("Success", 200, feedback_items)

    except Exception as e:
        print(f"Error fetching data from DynamoDB: {e}")
        return generateResponse("Internal Server Error", 500, [])