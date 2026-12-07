"""Адаптеры к шлюзу уведомлений.

Email уходит по SMTP; в локальной разработке это MailHog (http://localhost:8025
показывает все письма). SMS пока заглушка за тем же интерфейсом: только пишет в лог.
"""

import logging
import smtplib
import socket
from email.message import EmailMessage

from app.application.notifications import Message
from app.config import get_settings

log = logging.getLogger("findit.notifications")


def _ipv4_only(getaddrinfo):
    """Оставить только IPv4. У Render нет маршрута IPv6, и первый адрес Gmail даёт ENETUNREACH."""

    def ipv4_only(host, port, family=0, type=0, proto=0, flags=0):
        if family in (0, socket.AF_UNSPEC):
            family = socket.AF_INET
        return getaddrinfo(host, port, family, type, proto, flags)

    return ipv4_only


class SmtpEmailSender:
    def __init__(
        self,
        host: str,
        port: int,
        sender: str,
        username: str | None = None,
        password: str | None = None,
    ) -> None:
        self._host, self._port, self._sender = host, port, sender
        self._username = (username or "").strip() or None
        # Пароль приложения Google показывают группами через пробел — SMTP его так не примет.
        self._password = (password or "").replace(" ", "").strip() or None

    def send(self, message: Message) -> None:
        if not message.to_email:
            return
        mail = EmailMessage()
        mail["From"] = self._sender
        mail["To"] = message.to_email
        mail["Subject"] = message.subject
        mail.set_content(message.body)
        # 465 — сразу TLS (SMTP_SSL). 587 и остальные с логином — STARTTLS.
        # Без логина (MailHog) соединение остаётся открытым SMTP.
        original = socket.getaddrinfo
        socket.getaddrinfo = _ipv4_only(original)
        try:
            if self._port == 465:
                smtp = smtplib.SMTP_SSL(self._host, self._port, timeout=10)
            else:
                smtp = smtplib.SMTP(self._host, self._port, timeout=10)
        finally:
            socket.getaddrinfo = original
        with smtp:
            if self._username and self._password:
                if self._port != 465:
                    smtp.starttls()
                smtp.login(self._username, self._password)
            smtp.send_message(mail)


class SmsStub:
    def send(self, message: Message) -> None:
        if message.to_phone:
            log.info("SMS (stub) to %s: %s", message.to_phone, message.subject)


class EmailAndSmsNotifier:
    """Отправляет письмо, если есть email, иначе SMS."""

    def __init__(self, email: SmtpEmailSender, sms: SmsStub) -> None:
        self._email, self._sms = email, sms

    def send(self, message: Message) -> None:
        if message.to_email:
            self._email.send(message)
        else:
            self._sms.send(message)


def get_notifier() -> EmailAndSmsNotifier:
    """Зависимость FastAPI. В тестах подменяется на FakeNotifier."""
    settings = get_settings()
    return EmailAndSmsNotifier(
        SmtpEmailSender(
            settings.smtp_host,
            settings.smtp_port,
            settings.mail_from,
            settings.smtp_user,
            settings.smtp_password,
        ),
        SmsStub(),
    )
