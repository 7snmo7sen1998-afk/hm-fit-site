package com.hmfit.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // HMFit's own small plugin: lock-screen rest timer and home-screen widget data (2.3.0)
        registerPlugin(HMNativePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
