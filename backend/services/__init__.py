"""
Services module
Combines WhatsApp/Voice services with CIRCULENS traceability services
"""

# WhatsApp and Voice services
from . import whatsapp_service
from . import call_service

# CIRCULENS traceability services
from . import collection
from . import segregation
from . import recycling
from . import trace
from . import database

__all__ = [
    'whatsapp_service',
    'call_service',
    'collection',
    'segregation',
    'recycling',
    'trace',
    'database'
]
