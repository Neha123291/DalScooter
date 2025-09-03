import boto3
import json
import os
from google.oauth2 import service_account
from googleapiclient.discovery import build

dynamodb = boto3.resource('dynamodb')
loginStatsTable = dynamodb.Table(os.environ.get("LOGIN_STATS_TABLE", "DalScooter-LoginStats"))

GOOGLE_SHEET_ID = os.environ.get("GOOGLE_SHEET_ID", "1IY_ftJ0yKmJyojA14-Iu5cnV_IVpaUsf9LAkw62eGho")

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
    
def updateGoogleSheets(login_stats):
    try:
        creds = getGoogleSheetCredentials()

        scopes = ["https://www.googleapis.com/auth/spreadsheets"]
        creds = service_account.Credentials.from_service_account_info(
            creds,
            scopes=scopes
        )
        service = build("sheets", "v4", credentials=creds)

        SPREADSHEET_ID = GOOGLE_SHEET_ID
        RANGE = "Sheet2"

        body = {
            "values" : login_stats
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
        res = loginStatsTable.scan()
        login_stats = res.get('Items', [])
        while 'LastEvaluatedKey' in res:
            res = loginStatsTable.scan(ExclusiveStartKey=res['LastEvaluatedKey'])
            login_stats.extend(res.get('Items', []))
        
        # Process login_stats as needed
        if not login_stats:
            print("No login stats found.")
            return {
                'statusCode': 200,
                'body': json.dumps('No login stats found.')
            }
        print(f"Found {len(login_stats)} login stats.")

        # Add the data to Google Sheets
        login_stats_data = []
        for item in login_stats:
            date = item.get('date', 'N/A')
            time = item.get('time', 'N/A')
            count = int(item.get('count', 0))
            login_stats_data.append([date, time, count])
        
        if login_stats_data:
            updateGoogleSheets(login_stats_data)
        else:
            print("No login stats data to update in Google Sheets.")
        return {
            'statusCode': 200,
            'body': json.dumps('Login stats processed successfully.')
        }
    except Exception as e:
        print(f"Error processing login stats: {e}")
        return {
            'statusCode': 500,
            'body': json.dumps('Error processing login stats.')
        }

lambda_handler(None, None)  # For testing purposes