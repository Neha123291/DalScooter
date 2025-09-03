import json
import os
import boto3
from datetime import datetime
import uuid
from datetime import timezone

dynamodb = boto3.resource("dynamodb")
FRANCHISE_TABLE = os.environ.get("FRANCHISE_TABLE", "DalScooter-Franchises")
franchiseTable = dynamodb.Table(FRANCHISE_TABLE)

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
        
        # Scan the DynamoDB table to get all franchises
        response = franchiseTable.scan()
        franchises = response.get('Items', [])

        # Handle pagination if necessary
        while 'LastEvaluatedKey' in response:
            response = franchiseTable.scan(ExclusiveStartKey=response['LastEvaluatedKey'])
            franchises.extend(response.get('Items', []))

        return generateResponse("Franchises retrieved successfully", 200, {"franchises": franchises})


    except Exception as e:
        print(f"Error processing franchise listing: {e}")
        return generateResponse("Internal Server Error", 500)