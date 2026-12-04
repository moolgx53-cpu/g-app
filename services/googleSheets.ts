import { GOOGLE_SHEETS_SCRIPT_URL } from "../constants";

export const sendToGoogleSheet = async (sheetName: string, data: any[]) => {
  if (!GOOGLE_SHEETS_SCRIPT_URL || (GOOGLE_SHEETS_SCRIPT_URL as string).includes("ضع_الرابط_هنا")) {
    console.warn("Google Sheets URL is not set in constants.ts");
    return;
  }

  const payload = {
    sheetName,
    data,
  };

  try {
    await fetch(GOOGLE_SHEETS_SCRIPT_URL, {
      method: "POST",
      mode: "no-cors",
      headers: {
        "Content-Type": "text/plain;charset=utf-8",
      },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    console.error("❌ Error sending to Google Sheet:", error);
  }
};

export const sendRowsSequentiallyToGoogleSheet = async (sheetName: string, rows: any[][]) => {
  if (!rows || rows.length === 0) return;
  for (const row of rows) {
    await sendToGoogleSheet(sheetName, row);
  }
};
