"""
Email service for sending approval requests and confirmations
Handles SMTP delivery with HTML templates
"""

import smtplib
import logging
import html
from typing import Dict, Tuple
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime
from .anomaly_models import OperationMetadata, XAIExplanation

logger = logging.getLogger(__name__)


class EmailService:
    """SMTP-based email delivery service"""

    def __init__(
        self,
        smtp_host: str,
        smtp_port: int,
        sender_email: str,
        smtp_password: str,
        use_tls: bool = True
    ):
        """
        Initialize email service

        Args:
            smtp_host: SMTP server host
            smtp_port: SMTP server port
            sender_email: From email address
            smtp_password: SMTP password
            use_tls: Use TLS for connection
        """
        self.smtp_host = smtp_host
        self.smtp_port = smtp_port
        self.sender_email = sender_email
        self.smtp_password = smtp_password
        self.use_tls = use_tls

    def send_approval_request(
        self,
        admin_email: str,
        operation: OperationMetadata,
        xai_explanation: XAIExplanation,
        approval_link: str,
        rejection_link: str
    ) -> Tuple[bool, str]:
        """
        Send anomaly approval request email

        Args:
            admin_email: Recipient email
            operation: Operation metadata
            xai_explanation: XAI explanation of anomalies
            approval_link: Link to approve operation
            rejection_link: Link to reject operation

        Returns:
            Tuple of (success, message)
        """
        try:
            # Build email content
            subject = f"[ACTION REQUIRED] Anomaly Detected - {operation.table.upper()} Operation"

            # Create HTML email body
            html_body = self._build_approval_email_html(
                operation=operation,
                xai_explanation=xai_explanation,
                approval_link=approval_link,
                rejection_link=rejection_link
            )

            # Send email
            success, message = self._send_smtp_email(
                recipient=admin_email,
                subject=subject,
                html_body=html_body
            )

            return success, message

        except Exception as e:
            error_msg = f"Error sending approval request email: {str(e)}"
            logger.error(error_msg)
            return False, error_msg

    def send_approval_confirmation(
        self,
        admin_email: str,
        operation_id: str,
        decision: str,
        operation_summary: str
    ) -> Tuple[bool, str]:
        """
        Send confirmation after approval/rejection decision

        Args:
            admin_email: Recipient email
            operation_id: Operation ID
            decision: "approved" or "rejected"
            operation_summary: Summary of operation

        Returns:
            Tuple of (success, message)
        """
        try:
            decision_text = "APPROVED" if decision == "approved" else "REJECTED"
            decision_color = "#28a745" if decision == "approved" else "#dc3545"

            # SECURITY: HTML-escape user-controlled values
            safe_operation_id = html.escape(operation_id)
            safe_summary = html.escape(operation_summary)

            html_body = f"""
            <html>
            <head>
                <style>
                    body {{ font-family: Arial, sans-serif; line-height: 1.6; color: #333; }}
                    .container {{ max-width: 600px; margin: 0 auto; padding: 20px; }}
                    .header {{ background-color: {decision_color}; color: white; padding: 20px; border-radius: 5px; }}
                    .content {{ margin-top: 20px; }}
                    .summary {{ background-color: #f5f5f5; padding: 15px; border-radius: 5px; }}
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h2>Operation {decision_text}</h2>
                    </div>
                    <div class="content">
                        <p>Your database operation has been <strong>{decision_text}</strong>.</p>
                        <p><strong>Operation ID:</strong> {safe_operation_id}</p>
                        <div class="summary">
                            <h3>Operation Summary</h3>
                            <pre>{safe_summary}</pre>
                        </div>
                        <p style="margin-top: 20px; color: #666; font-size: 12px;">
                            This is an automated notification. Do not reply to this email.
                        </p>
                    </div>
                </div>
            </body>
            </html>
            """

            subject = f"[{decision_text}] Operation {safe_operation_id}"

            success, message = self._send_smtp_email(
                recipient=admin_email,
                subject=subject,
                html_body=html_body
            )

            return success, message

        except Exception as e:
            error_msg = f"Error sending confirmation email: {str(e)}"
            logger.error(error_msg)
            return False, error_msg

    def send_expiration_notice(
        self,
        admin_email: str,
        operation_id: str
    ) -> Tuple[bool, str]:
        """
        Send notice that approval request has expired

        Args:
            admin_email: Recipient email
            operation_id: Operation ID

        Returns:
            Tuple of (success, message)
        """
        try:
            html_body = f"""
            <html>
            <head>
                <style>
                    body {{ font-family: Arial, sans-serif; line-height: 1.6; color: #333; }}
                    .container {{ max-width: 600px; margin: 0 auto; padding: 20px; }}
                    .warning {{ background-color: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 5px; }}
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="warning">
                        <h3>⚠️ Approval Request Expired</h3>
                        <p>The approval request for operation <strong>{operation_id}</strong> has expired and is no longer valid.</p>
                        <p>The operation was <strong>NOT executed</strong>.</p>
                        <p>If you intended to approve or reject this operation, please request a new review.</p>
                    </div>
                </div>
            </body>
            </html>
            """

            subject = f"[EXPIRED] Approval Request for {operation_id}"

            success, message = self._send_smtp_email(
                recipient=admin_email,
                subject=subject,
                html_body=html_body
            )

            return success, message

        except Exception as e:
            error_msg = f"Error sending expiration notice: {str(e)}"
            logger.error(error_msg)
            return False, error_msg

    def _build_approval_email_html(
        self,
        operation: OperationMetadata,
        xai_explanation: XAIExplanation,
        approval_link: str,
        rejection_link: str
    ) -> str:
        """Build HTML email body for approval request"""
        risk_colors = {
            'critical': '#dc3545',
            'high': '#fd7e14',
            'medium': '#ffc107',
            'low': '#28a745'
        }
        risk_color = risk_colors.get(xai_explanation.risk_level, '#6c757d')

        anomalies_html = ""
        for anomaly in xai_explanation.anomalies:
            anomalies_html += f"""
            <li>
                <strong>{anomaly.type.upper()}:</strong> {anomaly.description}<br/>
                <small>
                    Baseline: {anomaly.baseline_value:.2f} |
                    Observed: {anomaly.observed_value:.2f} |
                    Deviation: {anomaly.deviation_score:.1f}% |
                    Confidence: {anomaly.confidence:.1f}%
                </small>
            </li>
            """

        factors_html = ""
        for factor in xai_explanation.top_factors:
            factors_html += f"""
            <li>
                <strong>{factor.get('factor', 'Unknown')}:</strong>
                {factor.get('contribution', '0%')} contribution<br/>
                <small>{factor.get('explanation', '')}</small>
            </li>
            """

        html = f"""
        <html>
        <head>
            <style>
                body {{ font-family: Arial, sans-serif; line-height: 1.6; color: #333; }}
                .container {{ max-width: 700px; margin: 0 auto; padding: 20px; }}
                .header {{ background-color: {risk_color}; color: white; padding: 20px; border-radius: 5px; margin-bottom: 20px; }}
                .section {{ margin: 20px 0; padding: 15px; background-color: #f9f9f9; border-left: 4px solid {risk_color}; }}
                .operation-info {{ background-color: #fff; border: 1px solid #ddd; padding: 15px; border-radius: 5px; }}
                .operation-info table {{ width: 100%; }}
                .operation-info td {{ padding: 8px; }}
                .operation-info td:first-child {{ font-weight: bold; width: 30%; }}
                .action-buttons {{ text-align: center; margin: 30px 0; }}
                .btn {{ display: inline-block; padding: 12px 30px; margin: 0 10px; border-radius: 4px; text-decoration: none; font-weight: bold; }}
                .btn-approve {{ background-color: #28a745; color: white; }}
                .btn-reject {{ background-color: #dc3545; color: white; }}
                .footer {{ margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; color: #666; }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h2>🚨 Database Operation Requires Review</h2>
                    <p>An anomalous operation was detected and requires your approval before execution.</p>
                </div>

                <div class="operation-info">
                    <h3>Operation Details</h3>
                    <table>
                        <tr><td>Operation ID:</td><td><code>{operation.operation_id}</code></td></tr>
                        <tr><td>Type:</td><td>{operation.operation_type}</td></tr>
                        <tr><td>Table:</td><td>{operation.table}</td></tr>
                        <tr><td>Source Service:</td><td>{operation.source_service}</td></tr>
                        <tr><td>Detected At:</td><td>{operation.timestamp.strftime('%Y-%m-%d %H:%M:%S UTC')}</td></tr>
                        <tr><td>Risk Level:</td><td style="color: {risk_color}; font-weight: bold;">{xai_explanation.risk_level.upper()}</td></tr>
                    </table>
                </div>

                <div class="section">
                    <h3>Summary</h3>
                    <p>{xai_explanation.summary}</p>
                    <p><strong>Recommendation:</strong> {xai_explanation.recommendation}</p>
                </div>

                <div class="section">
                    <h3>Anomalies Detected ({len(xai_explanation.anomalies)})</h3>
                    <ul>
                        {anomalies_html}
                    </ul>
                </div>

                <div class="section">
                    <h3>Top Contributing Factors</h3>
                    <ol>
                        {factors_html}
                    </ol>
                </div>

                <div class="section">
                    <h3>Historical Context</h3>
                    <p>{xai_explanation.historical_context}</p>
                </div>

                <div class="action-buttons">
                    <p><strong>Please review the anomalies above and choose an action:</strong></p>
                    <a href="{approval_link}" class="btn btn-approve">✓ APPROVE OPERATION</a>
                    <a href="{rejection_link}" class="btn btn-reject">✗ REJECT OPERATION</a>
                </div>

                <div class="footer">
                    <p>This approval request expires in 24 hours.</p>
                    <p>⚠️ Do not click links if you did not initiate this operation.</p>
                    <p>This is an automated notification from the Anomaly Detection Service.</p>
                </div>
            </div>
        </body>
        </html>
        """

        return html

    def _send_smtp_email(
        self,
        recipient: str,
        subject: str,
        html_body: str
    ) -> Tuple[bool, str]:
        """
        Send email via SMTP

        Args:
            recipient: Recipient email address
            subject: Email subject
            html_body: HTML email body

        Returns:
            Tuple of (success, message)
        """
        try:
            # Create message
            msg = MIMEMultipart('alternative')
            msg['Subject'] = subject
            msg['From'] = self.sender_email
            msg['To'] = recipient

            # Attach HTML
            msg.attach(MIMEText(html_body, 'html'))

            # Connect and send
            with smtplib.SMTP(self.smtp_host, self.smtp_port) as server:
                if self.use_tls:
                    server.starttls()

                server.login(self.sender_email, self.smtp_password)
                server.send_message(msg)

            logger.info(f"Email sent successfully to {recipient}")
            return True, "Email sent successfully"

        except smtplib.SMTPAuthenticationError:
            error_msg = "SMTP authentication failed - check credentials"
            logger.error(error_msg)
            return False, error_msg
        except smtplib.SMTPException as e:
            error_msg = f"SMTP error: {str(e)}"
            logger.error(error_msg)
            return False, error_msg
        except Exception as e:
            error_msg = f"Error sending email: {str(e)}"
            logger.error(error_msg)
            return False, error_msg
