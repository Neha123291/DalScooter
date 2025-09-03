import json
import os
from datetime import datetime

def lambda_handler(event, context):
    """
    Simple health check endpoint for debugging API connectivity
    """
    
    # CORS headers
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
        
        # Health check response with environment info
        response_data = {
            'status': 'healthy',
            'timestamp': datetime.utcnow().isoformat(),
            'message': 'DALScooter API is running',
            'version': '2.0.0',
            'environment': os.environ.get('ENVIRONMENT', 'production'),
            'requestId': context.aws_request_id if context else 'local',
            'region': os.environ.get('AWS_REGION', 'us-east-1'),
            'service': 'dalscooter-health-check'
        }
        
        return {
            'statusCode': 200,
            'headers': cors_headers,
            'body': json.dumps(response_data)
        }
        
    except Exception as e:
        return {
            'statusCode': 500,
            'headers': cors_headers,
            'body': json.dumps({
                'status': 'unhealthy',
                'error': str(e),
                'timestamp': datetime.utcnow().isoformat()
            })
        }
