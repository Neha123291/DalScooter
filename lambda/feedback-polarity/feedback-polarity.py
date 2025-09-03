import boto3
import os
import json
import boto3.dynamodb
import boto3.dynamodb.conditions
from textblob import TextBlob
from datetime import datetime, timezone

from decimal import Decimal

from google.oauth2 import service_account
from googleapiclient.discovery import build


dynamodb = boto3.resource("dynamodb")
FEEDBACK_POLARITY_TABLE = os.environ.get("FEEDBACK_POLARITY_TABLE", "DalScooter-FeedbackPolarity")
FEEDBACK_TABLE = os.environ.get("FEEDBACK_TABLE", "DalScooter-Feedback")
FRANCHISE_TABLE = os.environ.get("FRANCHISE_TABLE", "DalScooter-Franchises")

GOOGLE_SHEET_ID = os.environ.get("GOOGLE_SHEET_ID", "1IY_ftJ0yKmJyojA14-Iu5cnV_IVpaUsf9LAkw62eGho")

polarityTable = dynamodb.Table(FEEDBACK_POLARITY_TABLE)
feedbackTable = dynamodb.Table(FEEDBACK_TABLE)
franchiseTable = dynamodb.Table(FRANCHISE_TABLE)

def getGoogleSheetCredentials():
    session = boto3.Session()
    client = session.client(service_name='secretsmanager', region_name='us-east-1')

    try: 
        secret_response = client.get_secret_value(SecretId='dalscooter-google-service-account-creds')
    except Exception as e:
        print(f"Error fetching Google Sheet credentials: {e}")
        raise
    if 'SecretString' in secret_response:
        secret = secret_response['SecretString']
        return json.loads(secret)
    else:
        raise ValueError("Google Sheet credentials not found in secret.")

def calcualte_polarity(customerFeedback: list):
    scores = [TextBlob(feedback).sentiment.polarity for feedback in customerFeedback]
    avg_score = sum(scores) / len(scores)
    return avg_score

def getFranchiseIds():
    franchise_ids = []
    try:
        response = franchiseTable.scan()

        if "Items" in response:
            franchise_ids.extend([item["franchiseId"] for item in response["Items"]])

            while 'LastEvaluatedKey' in response:
                response = franchiseTable.scan(ExclusiveStartKey=response['LastEvaluatedKey'])
                franchise_ids.extend([item["franchiseId"] for item in response["Items"]])
    except Exception as e:
        print(f"Error fetching franchise IDs: {e}")
    
    return franchise_ids

def getTimestamp(franchiseId):
    # We query the polarity table and get the latest timestamp
    try:
        res = polarityTable.query(
            KeyConditionExpression=boto3.dynamodb.conditions.Key("franchiseId").eq(franchiseId),
            ScanIndexForward=False,  # Get the latest item first
            Limit=1  # Only need the latest item
        )
        return res["Items"][0]["timestamp"] if res["Items"] else None
    except Exception as e:
        print(f"Error fetching timestamp for franchiseId {franchiseId}: {e}")
        return None

def getFeedbackItems(franchiseId):
    feedback_items = []

    timestamp = getTimestamp(franchiseId)
    print(timestamp)
    if timestamp:
        # If a timestamp exists, we only fetch feedback after that timestamp

        res = feedbackTable.query(
            IndexName="FranchiseFeedbackIndex",
            KeyConditionExpression=boto3.dynamodb.conditions.Key("franchiseId").eq(franchiseId) &
            boto3.dynamodb.conditions.Key("timestamp").gt(timestamp)
        )
    else:
        res = feedbackTable.query(
            IndexName="FranchiseFeedbackIndex",
            KeyConditionExpression=boto3.dynamodb.conditions.Key("franchiseId").eq(franchiseId)
        )
    print(res)
    # Collecting feedback comments
    if "Items" in res:
        feedback_items.extend([item["comment"] for item in res["Items"]])

        while 'LastEvaluatedKey' in res:
            res = feedbackTable.query(
                KeyConditionExpression=boto3.dynamodb.conditions.Key("franchiseId").eq(franchiseId),
                ExclusiveStartKey=res['LastEvaluatedKey']
            )
            feedback_items.extend([item["comment"] for item in res["Items"]])
    return feedback_items

def getPolarity(score):
    polarity = ""
    if score < -0.5:
        polarity = "NEGATIVE"
    elif score > 0.5:
        polarity = "POSITIVE"
    else:
        polarity = "NEUTRAL"
    return polarity

def updateGoogleSheets(polarity_queries):
    try:
        creds = getGoogleSheetCredentials()

        scopes = ["https://www.googleapis.com/auth/spreadsheets"]
        creds = service_account.Credentials.from_service_account_info(
            creds,
            scopes=scopes
        )
        service = build("sheets", "v4", credentials=creds)

        SPREADSHEET_ID = GOOGLE_SHEET_ID
        RANGE = "Sheet1"

        body = {
            "values" : polarity_queries
        }

        result = service.spreadsheets().values().append(
            spreadsheetId = SPREADSHEET_ID,
            range = RANGE,
            valueInputOption = "USER_ENTERED",
            insertDataOption = "INSERT_ROWS",
            body = body
        ).execute()
        
        print(f"{result.get('updates').get('updatedCells')} cells updated in Google Sheets.")
    except Exception as e:
        print(f"Error updating Google Sheets: {e}")
        raise

def lambda_handler(event, context):
    try:
        polarity_queries = []

        print("Starting sentiment analysis...")

        # Getting all franchiseIDs
        franchiseIds = getFranchiseIds()

        # For every franchise, get all the feedback data from the [FEEDBACK_TABLE]
        for franchiseId in franchiseIds:
            
            feedback_items = getFeedbackItems(franchiseId)

            print(feedback_items)
            if not feedback_items:
                print(f"No new feedback items found for franchiseId: {franchiseId}")
                continue
            
            score = calcualte_polarity(feedback_items)

            # Add the score to the Feedback Polarity Table
            polarity = getPolarity(score)

            now = datetime.now(timezone.utc)
            timestamp = now.isoformat(timespec='milliseconds').replace("+00:00","Z")

            polarity_queries.append([franchiseId, timestamp, polarity, score])

            polarityTable.put_item(Item = {
                "franchiseId": franchiseId,
                "timestamp" : timestamp,
                "polarity" : polarity,
                "score" : Decimal(str(score))
            })
        print("Completed sentiment analysis.")

        if not polarity_queries:
            print("No new polarity data to update in Google Sheets.")
            return
        print("Adding data to Google Sheets")
        updateGoogleSheets(polarity_queries)


    except Exception as e:
        print(e)
        print("Error")
