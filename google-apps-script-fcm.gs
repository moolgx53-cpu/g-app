/**
 * Google Apps Script Reference for ORIANA Academy (Sheets + FCM v1 Push Notifications)
 * ----------------------------------------------------------------------------------
 * Why this file exists:
 * Currently, the deployed Apps Script URL returns:
 *   "Exception: ليس لديك إذن لاستدعاء UrlFetchApp.fetch. الأذونات المطلوبة:
 *    https://www.googleapis.com/auth/script.external_request"
 *
 * How to fix it in 1 minute:
 * 1. Open script.google.com -> open your ORIANA project.
 * 2. Project Settings -> Enable "Show 'appsscript.json' manifest file in editor".
 * 3. Ensure appsscript.json includes these oauthScopes:
 *    {
 *      "timeZone": "Africa/Cairo",
 *      "exceptionLogging": "STACKDRIVER",
 *      "runtimeVersion": "V8",
 *      "oauthScopes": [
 *        "https://www.googleapis.com/auth/spreadsheets",
 *        "https://www.googleapis.com/auth/script.external_request",
 *        "https://www.googleapis.com/auth/firebase.messaging"
 *      ],
 *      "webapp": {
 *        "executeAs": "USER_DEPLOYING",
 *        "access": "ANYONE_ANONYMOUS"
 *      }
 *    }
 * 4. Run any function once from the Apps Script Editor (e.g. testAuth) and click
 *    "Review permissions -> Allow" to grant UrlFetchApp + FCM scopes.
 * 5. Click Deploy -> Manage deployments -> Edit -> New version -> Deploy.
 */

const FIREBASE_PROJECT_ID = 'clava-academy-c1040';

// Paste your Firebase Service Account JSON fields (from Firebase Console -> Project Settings -> Service Accounts)
const SERVICE_ACCOUNT = {
  client_email: 'PUT_YOUR_SERVICE_ACCOUNT_CLIENT_EMAIL_HERE',
  private_key: 'PUT_YOUR_SERVICE_ACCOUNT_PRIVATE_KEY_HERE',
};

function testAuth() {
  // Run this once inside Apps Script editor to authorize external requests
  UrlFetchApp.fetch('https://www.google.com', { muteHttpExceptions: true });
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');

    if (body.action === 'sendPushNotification') {
      const result = sendFcmNotifications(
        body.tokens || [],
        body.title || 'أكاديمية ORIANA',
        body.body || '',
        body.notifId || '',
        body.channelId || 'clava_alerts_v3',
        body.sound || 'clava_notification'
      );
      return ContentService.createTextOutput(JSON.stringify({ result: 'ok', details: result }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (body.sheetName && Array.isArray(body.data)) {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const sheet = ss.getSheetByName(body.sheetName) || ss.insertSheet(body.sheetName);
      sheet.appendRow(body.data);
      return ContentService.createTextOutput(JSON.stringify({ result: 'ok' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({ result: 'ignored' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ result: 'error', error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function sendFcmNotifications(tokens, title, body, notifId, channelId, sound) {
  if (!tokens || !tokens.length) return { sent: 0 };

  const accessToken = getFcmAccessToken();
  const url = 'https://fcm.googleapis.com/v1/projects/' + FIREBASE_PROJECT_ID + '/messages:send';
  let sent = 0;

  for (var i = 0; i < tokens.length; i++) {
    var token = tokens[i];
    if (!token) continue;

    var messagePayload = {
      message: {
        token: token,
        notification: {
          title: String(title),
          body: String(body),
        },
        data: {
          title: String(title),
          body: String(body),
          notifId: String(notifId || ''),
        },
        android: {
          priority: 'HIGH',
          notification: {
            channel_id: String(channelId || 'clava_alerts_v3'),
            sound: String(sound || 'clava_notification'),
            default_vibrate_timings: true,
            notification_priority: 'PRIORITY_MAX',
          },
        },
      },
    };

    var res = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + accessToken },
      payload: JSON.stringify(messagePayload),
      muteHttpExceptions: true,
    });

    if (res.getResponseCode() >= 200 && res.getResponseCode() < 300) {
      sent++;
    }
  }
  return { sent: sent, total: tokens.length };
}

function getFcmAccessToken() {
  const now = Math.floor(Date.now() / 1000);
  const header = Utilities.base64EncodeWebSafe(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = Utilities.base64EncodeWebSafe(
    JSON.stringify({
      iss: SERVICE_ACCOUNT.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  );
  const unsigned = header + '.' + claim;
  const signatureBytes = Utilities.computeRsaSha256Signature(
    unsigned,
    SERVICE_ACCOUNT.private_key.replace(/\\n/g, '\n')
  );
  const jwt = unsigned + '.' + Utilities.base64EncodeWebSafe(signatureBytes);

  const tokenResp = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post',
    payload: {
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    },
  });
  return JSON.parse(tokenResp.getContentText()).access_token;
}
