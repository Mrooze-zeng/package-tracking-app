use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use md5::{Digest, Md5};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderConfig {
    pub provider: String, // "demo" | "kuaidi100" | "kdniao" | "custom"
    pub kuaidi100_customer: Option<String>,
    pub kuaidi100_key: Option<String>,
    pub kdniao_business_id: Option<String>,
    pub kdniao_app_key: Option<String>,
    pub custom_endpoint: Option<String>,
    pub custom_api_key: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QueryRequest {
    pub tracking_number: String,
    pub carrier_code: String,
    pub phone_last4: Option<String>,
    pub config: ProviderConfig,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RawTrackingEvent {
    pub time: String,
    pub description: String,
    pub status_hint: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QueryResponse {
    pub ok: bool,
    pub provider: String,
    pub tracking_number: String,
    pub carrier_code: String,
    pub state_code: Option<String>,
    pub events: Vec<RawTrackingEvent>,
    pub message: Option<String>,
}

fn md5_hex_lower(input: &str) -> String {
    let mut hasher = Md5::new();
    hasher.update(input.as_bytes());
    let result = hasher.finalize();
    result.iter().map(|b| format!("{:02x}", b)).collect()
}

fn md5_hex_upper(input: &str) -> String {
    md5_hex_lower(input).to_uppercase()
}

async fn query_kuaidi100(req: &QueryRequest) -> Result<QueryResponse, String> {
    let customer = req
        .config
        .kuaidi100_customer
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "请先在设置中填写快递100 Customer ID".to_string())?;
    let key = req
        .config
        .kuaidi100_key
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "请先在设置中填写快递100 Key".to_string())?;

    let mut param = serde_json::json!({
        "com": req.carrier_code,
        "num": req.tracking_number,
        "resultv2": "4",
        "show": "0",
        "order": "desc"
    });
    if let Some(phone) = req.phone_last4.as_deref().map(str::trim) {
        if !phone.is_empty() {
            param["phone"] = serde_json::Value::String(phone.to_string());
        }
    }

    let param_str = param.to_string();
    let sign = md5_hex_upper(&format!("{}{}{}", param_str, key, customer));

    let client = reqwest::Client::new();
    let resp = client
        .post("https://poll.kuaidi100.com/poll/query.do")
        .form(&[
            ("customer", customer),
            ("sign", sign.as_str()),
            ("param", param_str.as_str()),
        ])
        .send()
        .await
        .map_err(|e| format!("请求快递100接口失败: {}", e))?;

    let body: serde_json::Value = resp
        .json()
        .await
        .map_err(|e| format!("解析快递100响应失败: {}", e))?;

    let message = body
        .get("message")
        .and_then(|v| v.as_str())
        .unwrap_or("ok")
        .to_string();

    if body.get("returnCode").is_some() && body.get("status").and_then(|v| v.as_str()) != Some("200")
    {
        return Ok(QueryResponse {
            ok: false,
            provider: "kuaidi100".to_string(),
            tracking_number: req.tracking_number.clone(),
            carrier_code: req.carrier_code.clone(),
            state_code: None,
            events: vec![],
            message: Some(message),
        });
    }

    let events = body
        .get("data")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .map(|item| RawTrackingEvent {
                    time: item
                        .get("ftime")
                        .or_else(|| item.get("time"))
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string(),
                    description: item
                        .get("context")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string(),
                    status_hint: item
                        .get("status")
                        .and_then(|v| v.as_str())
                        .map(|s| s.to_string()),
                })
                .collect()
        })
        .unwrap_or_default();

    Ok(QueryResponse {
        ok: true,
        provider: "kuaidi100".to_string(),
        tracking_number: req.tracking_number.clone(),
        carrier_code: req.carrier_code.clone(),
        state_code: body
            .get("state")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string()),
        events,
        message: Some(message),
    })
}

fn map_carrier_to_kdniao(code: &str) -> &str {
    match code {
        "shunfeng" => "SF",
        "zhongtong" => "ZTO",
        "yuantong" => "YTO",
        "yunda" => "YD",
        "shentong" => "STO",
        "jd" => "JD",
        "ems" => "EMS",
        "jtexpress" => "JTSD",
        "debangkuaidi" => "DBL",
        "danniao" => "DN",
        other => other,
    }
}

async fn query_kdniao(req: &QueryRequest) -> Result<QueryResponse, String> {
    let business_id = req
        .config
        .kdniao_business_id
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "请先在设置中填写快递鸟 EBusinessID".to_string())?;
    let app_key = req
        .config
        .kdniao_app_key
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "请先在设置中填写快递鸟 AppKey".to_string())?;

    let shipper_code = map_carrier_to_kdniao(&req.carrier_code);
    let mut request_data = serde_json::json!({
        "ShipperCode": shipper_code,
        "LogisticCode": req.tracking_number,
    });
    if let Some(phone) = req.phone_last4.as_deref().map(str::trim) {
        if !phone.is_empty() {
            request_data["CustomerName"] = serde_json::Value::String(phone.to_string());
        }
    }

    let request_data_str = request_data.to_string();
    let digest = md5_hex_lower(&format!("{}{}", request_data_str, app_key));
    let data_sign = BASE64.encode(digest.as_bytes());

    let client = reqwest::Client::new();
    let resp = client
        .post("https://api.kdniao.com/Ebusiness/EbusinessOrderHandle.aspx")
        .form(&[
            ("RequestData", request_data_str.as_str()),
            ("EBusinessID", business_id),
            ("RequestType", "1002"),
            ("DataSign", data_sign.as_str()),
            ("DataType", "2"),
        ])
        .send()
        .await
        .map_err(|e| format!("请求快递鸟接口失败: {}", e))?;

    let body: serde_json::Value = resp
        .json()
        .await
        .map_err(|e| format!("解析快递鸟响应失败: {}", e))?;

    let success = body.get("Success").and_then(|v| v.as_bool()).unwrap_or(false);
    let reason = body
        .get("Reason")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    let mut events: Vec<RawTrackingEvent> = body
        .get("Traces")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .map(|item| RawTrackingEvent {
                    time: item
                        .get("AcceptTime")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string(),
                    description: item
                        .get("AcceptStation")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string(),
                    status_hint: item
                        .get("Action")
                        .and_then(|v| v.as_str())
                        .map(|s| s.to_string()),
                })
                .collect()
        })
        .unwrap_or_default();

    events.reverse();

    Ok(QueryResponse {
        ok: success,
        provider: "kdniao".to_string(),
        tracking_number: req.tracking_number.clone(),
        carrier_code: req.carrier_code.clone(),
        state_code: body
            .get("StateEx")
            .or_else(|| body.get("State"))
            .and_then(|v| v.as_str())
            .map(|s| s.to_string()),
        events,
        message: reason,
    })
}

async fn query_custom(req: &QueryRequest) -> Result<QueryResponse, String> {
    let endpoint = req
        .config
        .custom_endpoint
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "请先在设置中填写自定义聚合接口 URL".to_string())?;

    let client = reqwest::Client::new();
    let mut builder = client.post(endpoint).json(&serde_json::json!({
        "trackingNumber": req.tracking_number,
        "carrierCode": req.carrier_code,
        "phoneLast4": req.phone_last4,
    }));

    if let Some(api_key) = req.config.custom_api_key.as_deref().map(str::trim) {
        if !api_key.is_empty() {
            builder = builder.bearer_auth(api_key);
        }
    }

    let resp = builder
        .send()
        .await
        .map_err(|e| format!("请求自定义接口失败: {}", e))?;

    let body: serde_json::Value = resp
        .json()
        .await
        .map_err(|e| format!("解析自定义接口响应失败: {}", e))?;

    let events = body
        .get("events")
        .or_else(|| body.get("data"))
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .map(|item| RawTrackingEvent {
                    time: item
                        .get("time")
                        .or_else(|| item.get("ftime"))
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string(),
                    description: item
                        .get("description")
                        .or_else(|| item.get("context"))
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string(),
                    status_hint: item
                        .get("status")
                        .and_then(|v| v.as_str())
                        .map(|s| s.to_string()),
                })
                .collect()
        })
        .unwrap_or_default();

    Ok(QueryResponse {
        ok: body.get("ok").and_then(|v| v.as_bool()).unwrap_or(true),
        provider: "custom".to_string(),
        tracking_number: req.tracking_number.clone(),
        carrier_code: req.carrier_code.clone(),
        state_code: body
            .get("stateCode")
            .or_else(|| body.get("state"))
            .and_then(|v| v.as_str())
            .map(|s| s.to_string()),
        events,
        message: body
            .get("message")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string()),
    })
}

#[tauri::command]
async fn query_shipment(req: QueryRequest) -> Result<QueryResponse, String> {
    match req.config.provider.as_str() {
        "kuaidi100" => query_kuaidi100(&req).await,
        "kdniao" => query_kdniao(&req).await,
        "custom" => query_custom(&req).await,
        _ => Err("当前处于演示模式，请使用内置模拟数据或切换到真实开放接口".to_string()),
    }
}

#[tauri::command]
fn ping() -> &'static str {
    "pong"
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![query_shipment, ping])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
