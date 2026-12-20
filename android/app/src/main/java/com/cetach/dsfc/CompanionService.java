package com.cetach.dsfc;

import android.companion.AssociationInfo;
import android.companion.CompanionDeviceService;

/**
 * 配套设备服务：让系统在「选择要由 ChatDS 管理的设备」对话框中显示本应用。
 */
public class CompanionService extends CompanionDeviceService {
    @Override
    public void onDeviceAppeared(AssociationInfo info) {
        // 设备出现：预留
    }

    @Override
    public void onDeviceDisappeared(AssociationInfo info) {
        // 设备消失：预留
    }
}
