package com.clava.academy;

import android.webkit.WebView;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ClavaBridge")
public class ClavaBridgePlugin extends Plugin {

    @Override
    public void load() {
        super.load();
        if (getActivity() instanceof MainActivity && getBridge() != null) {
            WebView wv = getBridge().getWebView();
            ((MainActivity) getActivity()).attachWebViewBridge(wv);
        }
    }
}
