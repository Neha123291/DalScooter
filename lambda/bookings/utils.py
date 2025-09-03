import json
from decimal import Decimal

def decimal_default(obj):
    """Convert Decimal objects to float for JSON serialization"""
    if isinstance(obj, Decimal):
        return float(obj)
    raise TypeError

def get_cors_headers():
    """Get CORS headers for API responses"""
    return {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
        'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
        'Content-Type': 'application/json'
    }

def error_response(message, status_code, cors_headers):
    """Return error response with CORS headers"""
    return {
        'statusCode': status_code,
        'headers': cors_headers,
        'body': json.dumps({
            'error': message,
            'statusCode': status_code
        })
    }

def success_response(data, status_code=200, cors_headers=None):
    """Return success response with CORS headers"""
    if cors_headers is None:
        cors_headers = get_cors_headers()
    
    return {
        'statusCode': status_code,
        'headers': cors_headers,
        'body': json.dumps(data)
    } 