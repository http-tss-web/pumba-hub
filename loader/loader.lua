--[[=========================================================================
  PUMBA HUB - LOADER (key gate)
  Di-load di Solara: loadstring(game:HttpGet("<raw loader url>"))()
  Alur: key tersimpan -> POST /load (key + hwid + placeId) -> terima source
        main -> loadstring -> jalan. Kalau key belum ada / gagal -> UI key.
=========================================================================]]--
local API_BASE = "https://pumba-hub-api.pages.dev"
-- Host cadangan (logic sama). Sebagian ISP/DNS memblokir *.workers.dev,
-- jadi urutan dicoba: API_BASE dulu, kalau gagal pindah ke API_FALLBACK.
local API_FALLBACK = "https://pumba-hub-api.pumba-hub.workers.dev"
local GET_KEY_URL = "https://discord.gg/YFxq3dTqAR"
local KEY_FILE = "pumba_key.txt"
local HWID_FILE = "pumba_hwid.txt"
local LOADER_VER = "1.0.2"

local genv = getgenv or function()
	return _G
end

local function say(...)
	local parts = {}
	for i = 1, select("#", ...) do
		parts[#parts + 1] = tostring(select(i, ...))
	end
	print("[PUMBA] " .. table.concat(parts, " "))
end

local function svc(name)
	local ok, s = pcall(function()
		return game:GetService(name)
	end)
	if ok then
		return s
	end
	return nil
end

local HttpService = svc("HttpService")

local function readSafe(path)
	if type(isfile) == "function" then
		local ok, exists = pcall(isfile, path)
		if not ok or not exists then
			return nil
		end
	else
		return nil
	end
	local ok, data = pcall(readfile, path)
	if ok and type(data) == "string" then
		return data
	end
	return nil
end

local function writeSafe(path, data)
	if type(writefile) == "function" then
		pcall(writefile, path, data)
	end
end

local function trim(s)
	s = tostring(s or "")
	s = s:gsub("^%s+", "")
	s = s:gsub("%s+$", "")
	return s
end

-- ---------- HWID ----------
-- Utamakan ID asli perangkat (RbxAnalyticsService) supaya file pumba_hwid.txt
-- yang di-copy ke PC lain tidak bisa dipakai buat lolos HWID.
local function getHwid()
	local id = nil
	pcall(function()
		local analytics = svc("RbxAnalyticsService")
		if analytics then
			id = analytics:GetClientId()
		end
	end)
	id = trim(id)
	if #id >= 8 then
		writeSafe(HWID_FILE, id)
		return id
	end
	local cached = trim(readSafe(HWID_FILE))
	if #cached >= 8 then
		return cached
	end
	pcall(function()
		if HttpService then
			id = HttpService:GenerateGUID(false)
		end
	end)
	if type(id) ~= "string" or id == "" then
		id = "fallback-" .. tostring(os.time()) .. "-" .. tostring(math.random(100000, 999999))
	end
	id = trim(id)
	writeSafe(HWID_FILE, id)
	return id
end

-- ---------- HTTP ----------
-- Beberapa executor punya request() yang rewel:
--   * Solara: request() nunggu bridge lokalhost yang nggak jawab -> HANG
--     (pcall TIDAK bisa memotong panggilan yang menggantung)
--   * sebagian lain: error untuk respons besar
-- Jadi tiap request dijalankan di task.spawn + dipantau timeout, lalu dicoba
-- transport lain kalau gagal. Transport yang berhasil diingat (sticky) biar
-- panggilan berikutnya langsung lewat jalur itu.
--   1. request / http_request / syn.request   (UNC, standar)
--   2. game:HttpPost / game:HttpGet           (dipakai Solara)
-- Hasil normal: { status = <angka>, body = <string> }.
local PREF = nil -- "unc" | "game" | nil
local PREF_HOST = nil -- base URL yang terakhir berhasil
local T_UNC = 6 -- detik
local T_GAME = 25 -- detik (respons /load bisa 2-3 MB)

local function nowSec()
	local ok, v = pcall(function()
		return tick()
	end)
	if ok and type(v) == "number" then
		return v
	end
	return os.time()
end

local function normRes(res)
	if type(res) ~= "table" then
		return nil, nil
	end
	local status = tonumber(res.StatusCode or res.Status or res.status or res.statusCode)
	local body = res.Body
	if body == nil then
		body = res.body
	end
	if body == nil then
		body = ""
	end
	return status, tostring(body)
end

-- jalanin fn dengan batas waktu; kalau hang, tinggalin & lapor timeout
local function runWithTimeout(fn, timeout)
	local box = { done = false }
	local spawned = pcall(function()
		task.spawn(function()
			local ok, a, b = pcall(fn)
			box.ok = ok
			box.a = a
			box.b = b
			box.done = true
		end)
	end)
	if not spawned then
		local ok, a, b = pcall(fn)
		return ok, a, b
	end
	local t0 = nowSec()
	while not box.done do
		if nowSec() - t0 >= timeout then
			return false, "timeout", nil
		end
		local okWait = pcall(function()
			task.wait(0.05)
		end)
		if not okWait then
			break
		end
	end
	if not box.done then
		local ok, a, b = pcall(fn)
		return ok, a, b
	end
	return box.ok, box.a, box.b
end

local function uncFn()
	local fn = nil
	pcall(function()
		fn = (syn and syn.request) or request or http_request or (http and http.request)
	end)
	if type(fn) == "function" then
		return fn
	end
	return nil
end

local function callUnc(url, method, headers, body)
	local fn = uncFn()
	if not fn then
		return nil, "no_unc"
	end
	local opts = { Url = url, Method = method, Headers = headers }
	if body ~= nil then
		opts.Body = body
	end
	local ok, res = pcall(fn, opts)
	if not ok then
		return nil, tostring(res)
	end
	local status, text = normRes(res)
	if not status then
		return nil, "balasan tidak valid"
	end
	return status, text
end

local function callGameHttp(url, method, headers, body)
	local ctype = headers and headers["Content-Type"] or "application/json"
	-- HttpPost/HttpGet Roblox melempar error untuk status >= 400; ambil kode
	-- status dari pesannya biar alasan penolakan tetap kebaca.
	local function statusFromErr(msg)
		local s = tostring(msg or "")
		local code = s:match("HttpError:%s*(%d%d%d)") or s:match("(%d%d%d)")
		if code then
			return tonumber(code)
		end
		return 0
	end
	if method == "POST" then
		local has = false
		pcall(function()
			has = type(game.HttpPost) == "function"
		end)
		if not has then
			return nil, "no_game_httppost"
		end
		local ok, res = pcall(function()
			return game:HttpPost(url, body or "", ctype)
		end)
		if not ok then
			local code = statusFromErr(res)
			if code >= 400 then
				return code, ""
			end
			return nil, tostring(res)
		end
		if type(res) == "string" then
			return 200, res
		end
		local status, text = normRes(res)
		if not status then
			return nil, "balasan tidak valid"
		end
		return status, text
	end
	local has = false
	pcall(function()
		has = type(game.HttpGet) == "function"
	end)
	if not has then
		return nil, "no_game_httpget"
	end
	local ok, res = pcall(function()
		return game:HttpGet(url)
	end)
	if not ok then
		local code = statusFromErr(res)
		if code >= 400 then
			return code, ""
		end
		return nil, tostring(res)
	end
	if type(res) == "string" then
		return 200, res
	end
	local status, text = normRes(res)
	if not status then
		return nil, "balasan tidak valid"
	end
	return status, text
end

local function isSolara()
	local found = false
	pcall(function()
		local id = identifyexecutor and identifyexecutor() or ""
		if type(id) == "string" and id:lower():find("solara", 1, true) then
			found = true
		end
	end)
	return found
end

local function transportOrder()
	if PREF == "game" then
		return { "game", "unc" }
	elseif PREF == "unc" then
		return { "unc", "game" }
	end
	-- belum tahu: di Solara, request() hang -> langsung game dulu
	if isSolara() then
		return { "game", "unc" }
	end
	return { "unc", "game" }
end

-- daftar host yang dicoba berurutan (yang terakhir berhasil didahulukan)
local function hostOrder()
	local list, seen = {}, {}
	local function add(u)
		u = tostring(u or "")
		u = u:gsub("/+$", "")
		if u ~= "" and not seen[u] then
			seen[u] = true
			list[#list + 1] = u
		end
	end
	add(PREF_HOST)
	add(API_BASE)
	add(API_FALLBACK)
	return list
end

-- balik: { status, body } | nil, err
-- Satu request dicoba ke tiap host (yang utama dulu) x tiap transport.
-- Status HTTP apa pun (termasuk 4xx/5xx) = server menjawab -> langsung balik.
-- Cuma kegagalan jaringan / timeout yang bikin pindah host.
local function httpCall(method, path, tbl)
	local headers = { ["Content-Type"] = "application/json" }
	local body = nil
	if tbl ~= nil then
		local ok, enc = pcall(function()
			return HttpService:JSONEncode(tbl)
		end)
		if not ok or type(enc) ~= "string" then
			return nil, "gagal encode body"
		end
		body = enc
	end
	local lastErr = "tidak ada transport HTTP"
	local hosts = hostOrder()
	for _, name in ipairs(transportOrder()) do
		local fn = name == "game" and callGameHttp or callUnc
		local timeout = name == "game" and T_GAME or T_UNC
		for _, host in ipairs(hosts) do
			local url = host .. path
			local ok, status, text = runWithTimeout(function()
				return fn(url, method, headers, body)
			end, timeout)
			if ok and status then
				PREF = name
				PREF_HOST = host
				-- bagikan ke guard di dalam main (biar nggak nyoba host mati lagi)
				pcall(function()
					local g = genv()
					if type(g) == "table" then
						g.PUMBA_API_HOST = host
						g.PUMBA_API_TRANSPORT = name
					end
				end)
				return { status = status, body = text or "" }
			end
			if ok then
				lastErr = tostring(status)
			else
				lastErr = tostring(status) == "timeout" and (name .. " timeout") or tostring(status)
			end
		end
	end
	return nil, lastErr
end

-- GET teks biasa (dipakai buat ambil /config)
local function getText(path)
	local res = httpCall("GET", path)
	if not res then
		return nil
	end
	if res.status >= 400 then
		return nil
	end
	return tostring(res.body or "")
end

local function postJson(path, tbl)
	local res, err = httpCall("POST", path, tbl)
	if not res then
		return nil, tostring(err or "Gagal menghubungi server")
	end
	return res
end

-- ---------- API ----------
-- balik: sourceLua | nil, reason, message
local function fetchScript(key, hwid)
	local res, err = postJson("/load", {
		key = key,
		hwid = hwid,
		placeId = game.PlaceId,
		gameId = game.GameId,
		v = LOADER_VER,
	})
	if not res then
		return nil, "network", tostring(err or "Gagal menghubungi server")
	end
	if res.status == 200 and res.body ~= "" then
		-- Sebagian executor (mis. Solara) tidak meneruskan status HTTP dari
		-- game:HttpPost, jadi body error JSON bisa kelihatan seperti 200.
		-- Script Lua asli tidak mungkin diawali "{", jadi deteksi di sini.
		local body = tostring(res.body)
		local trimmed = body:match("^%s*(.-)%s*$") or body
		if trimmed:sub(1, 1) == "{" then
			local okJson, data = pcall(function()
				return HttpService:JSONDecode(trimmed)
			end)
			if okJson and type(data) == "table" and (data.ok == false or data.reason or data.error) then
				local reason = tostring(data.reason or data.error or "error")
				local message = tostring(data.message or data.reason or "Gagal memuat script")
				return nil, reason, message
			end
		end
		return body, nil, nil
	end
	local reason, message = "error", "Gagal (" .. tostring(res.status) .. ")"
	pcall(function()
		local data = HttpService:JSONDecode(res.body)
		if type(data) == "table" then
			reason = tostring(data.reason or reason)
			message = tostring(data.message or data.reason or message)
		end
	end)
	return nil, reason, message
end

local function clearSavedKey()
	writeSafe(KEY_FILE, "")
end

local REASON_TEXT = {
	invalid_key = "Key tidak ditemukan",
	expired = "Key sudah kedaluwarsa",
	banned = "Key diblokir",
	hwid_mismatch = "Key terpakai di perangkat lain",
	hwid_required = "HWID tidak terbaca",
	unsupported_game = "Game ini belum didukung",
	plan_mismatch = "Key tidak berlaku untuk game ini",
	no_key = "Key kosong",
	rate_limited = "Terlalu banyak percobaan, tunggu sebentar",
	server_error = "Server sedang bermasalah, coba lagi nanti",
	script_missing = "Script belum tersedia di server",
	server_misconfig = "Server belum dikonfigurasi",
}

local function reasonText(reason, message)
	if message and message ~= "" and message ~= reason then
		return message
	end
	return REASON_TEXT[reason] or message or "Gagal validasi key"
end

-- ---------- RUN MAIN ----------
local function runMain(source)
	local fn, cerr = loadstring(source, "=PUMBA_MAIN")
	if type(fn) ~= "function" then
		return false, tostring(cerr or "loadstring gagal")
	end
	local ok, rerr = pcall(fn)
	if not ok then
		return false, tostring(rerr)
	end
	return true
end

-- ---------- KEY UI ----------
local function buildKeyUI(startKey, startStatus, onLogin, onGetKey)
	local host = nil
	pcall(function()
		host = (gethui and gethui()) or svc("CoreGui") or game:GetService("CoreGui")
	end)
	if host == nil then
		pcall(function()
			local plr = svc("Players").LocalPlayer
			host = plr and plr:FindFirstChild("PlayerGui")
		end)
	end
	if host == nil then
		return nil
	end
	pcall(function()
		local old = host:FindFirstChild("PUMBA_HUB_Loader")
		if old then
			old:Destroy()
		end
	end)

	local ACCENT = Color3.fromRGB(229, 72, 77)
	local ACCENT_HOVER = Color3.fromRGB(240, 98, 103)
	local BG = Color3.fromRGB(13, 9, 10)
	local PANEL = Color3.fromRGB(23, 17, 18)
	local CARD = Color3.fromRGB(29, 24, 25)
	local TEXT = Color3.fromRGB(244, 240, 241)
	local DIM = Color3.fromRGB(158, 143, 146)
	local STROKE = Color3.fromRGB(58, 42, 44)

	local gui = Instance.new("ScreenGui")
	gui.Name = "PUMBA_HUB_Loader"
	gui.ResetOnSpawn = false
	gui.IgnoreGuiInset = true
	gui.DisplayOrder = 200
	gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	gui.Parent = host

	local win = Instance.new("Frame")
	win.Name = "Main"
	win.Size = UDim2.fromOffset(400, 320)
	win.Position = UDim2.new(0.5, -200, 0.5, -160)
	win.BackgroundColor3 = BG
	win.BackgroundTransparency = 0.03
	win.BorderSizePixel = 0
	win.Active = true
	win.Parent = gui

	local winCorner = Instance.new("UICorner")
	winCorner.CornerRadius = UDim.new(0, 16)
	winCorner.Parent = win

	local winStroke = Instance.new("UIStroke")
	winStroke.Color = STROKE
	winStroke.Thickness = 1
	winStroke.Transparency = 0.2
	winStroke.Parent = win

	local function mk(cls, props, parent)
		local o = Instance.new(cls)
		for k, v in pairs(props or {}) do
			o[k] = v
		end
		if parent then
			o.Parent = parent
		end
		return o
	end

	-- drag
	local dragging, dragStart, startPos = false, nil, nil
	win.InputBegan:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.MouseButton1 then
			dragging = true
			dragStart = input.Position
			startPos = win.Position
			input.Changed:Connect(function()
				if input.UserInputState == Enum.UserInputState.End then
					dragging = false
				end
			end)
		end
	end)
	win.InputChanged:Connect(function(input)
		if dragging and input.UserInputType == Enum.UserInputType.MouseMovement then
			local delta = input.Position - dragStart
			win.Position = UDim2.new(
				startPos.X.Scale,
				startPos.X.Offset + delta.X,
				startPos.Y.Scale,
				startPos.Y.Offset + delta.Y
			)
		end
	end)

	-- topbar
	local logoBox = mk("Frame", {
		Name = "Logo",
		Size = UDim2.fromOffset(34, 34),
		Position = UDim2.fromOffset(16, 14),
		BackgroundColor3 = CARD,
		BorderSizePixel = 0,
	}, win)
	local lc = mk("UICorner", { CornerRadius = UDim.new(0, 9) }, logoBox)
	local ls = mk("UIStroke", { Color = STROKE, Thickness = 1, Transparency = 0.25 }, logoBox)
	local logoText = mk("TextLabel", {
		Size = UDim2.fromScale(1, 1),
		BackgroundTransparency = 1,
		Text = "P",
		Font = Enum.Font.GothamBlack,
		TextSize = 18,
		TextColor3 = ACCENT,
	}, logoBox)

	mk("TextLabel", {
		Name = "Title",
		Size = UDim2.fromOffset(240, 20),
		Position = UDim2.fromOffset(60, 15),
		BackgroundTransparency = 1,
		Text = 'PUMBA <font color="#e5484d">HUB</font>',
		RichText = true,
		Font = Enum.Font.GothamBlack,
		TextSize = 17,
		TextColor3 = TEXT,
		TextXAlignment = Enum.TextXAlignment.Left,
	}, win)

	mk("TextLabel", {
		Name = "Sub",
		Size = UDim2.fromOffset(240, 14),
		Position = UDim2.fromOffset(60, 34),
		BackgroundTransparency = 1,
		Text = "KEY LOGIN - LOADER v" .. LOADER_VER,
		Font = Enum.Font.GothamMedium,
		TextSize = 9,
		TextColor3 = DIM,
		TextXAlignment = Enum.TextXAlignment.Left,
	}, win)

	local closeBtn = mk("TextButton", {
		Name = "Close",
		Size = UDim2.fromOffset(28, 28),
		Position = UDim2.new(1, -40, 0, 16),
		BackgroundColor3 = CARD,
		BorderSizePixel = 0,
		Text = "X",
		Font = Enum.Font.GothamBold,
		TextSize = 11,
		TextColor3 = DIM,
		AutoButtonColor = false,
	}, win)
	mk("UICorner", { CornerRadius = UDim.new(0, 8) }, closeBtn)

	local line = mk("Frame", {
		Size = UDim2.new(1, -32, 0, 1),
		Position = UDim2.fromOffset(16, 60),
		BackgroundColor3 = STROKE,
		BackgroundTransparency = 0.35,
		BorderSizePixel = 0,
	}, win)

	mk("TextLabel", {
		Size = UDim2.new(1, -32, 0, 16),
		Position = UDim2.fromOffset(16, 74),
		BackgroundTransparency = 1,
		Text = "MASUKKAN KEY",
		Font = Enum.Font.GothamBold,
		TextSize = 10,
		TextColor3 = Color3.fromRGB(255, 157, 160),
		TextXAlignment = Enum.TextXAlignment.Left,
	}, win)

	-- Key disamarkan jadi bintang. TextBox Roblox tidak punya mode password,
	-- jadi teks asli dibuat transparan lalu ditutup label "*" sepanjang key.
	local PLACEHOLDER_KEY = "PUMBA-XXXX-XXXX-XXXX"
	local box = mk("TextBox", {
		Name = "KeyBox",
		Size = UDim2.new(1, -32, 0, 40),
		Position = UDim2.fromOffset(16, 94),
		BackgroundColor3 = PANEL,
		BorderSizePixel = 0,
		Text = tostring(startKey or ""),
		PlaceholderText = "",
		PlaceholderColor3 = Color3.fromRGB(110, 96, 98),
		Font = Enum.Font.GothamMedium,
		TextSize = 13,
		TextColor3 = TEXT,
		TextTransparency = 1,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Center,
		ClearTextOnFocus = false,
	}, win)
	mk("UICorner", { CornerRadius = UDim.new(0, 10) }, box)
	local boxStroke = mk("UIStroke", { Color = STROKE, Thickness = 1, Transparency = 0.3 }, box)
	local boxPad = mk("UIPadding", {
		PaddingLeft = UDim.new(0, 12),
		PaddingRight = UDim.new(0, 12),
	}, box)
	local keyMask = mk("TextLabel", {
		Name = "KeyMask",
		Size = UDim2.new(1, 0, 1, 0),
		BackgroundTransparency = 1,
		Text = "",
		Font = Enum.Font.GothamMedium,
		TextSize = 13,
		TextColor3 = TEXT,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Center,
		Active = false,
		ZIndex = 3,
	}, box)
	local function refreshMask()
		local raw = tostring(box.Text or "")
		if raw == "" then
			keyMask.Text = PLACEHOLDER_KEY
			keyMask.TextColor3 = Color3.fromRGB(110, 96, 98)
		else
			keyMask.Text = string.rep("*", #raw)
			keyMask.TextColor3 = TEXT
		end
	end
	refreshMask()
	box:GetPropertyChangedSignal("Text"):Connect(refreshMask)

	local status = mk("TextLabel", {
		Name = "Status",
		Size = UDim2.new(1, -32, 0, 38),
		Position = UDim2.fromOffset(16, 140),
		BackgroundTransparency = 1,
		Text = tostring(startStatus or "Key belum dimasukkan"),
		Font = Enum.Font.GothamMedium,
		TextSize = 10,
		TextColor3 = DIM,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Top,
		TextWrapped = true,
	}, win)

	local login = mk("TextButton", {
		Name = "Login",
		Size = UDim2.new(1, -32, 0, 44),
		Position = UDim2.fromOffset(16, 186),
		BackgroundColor3 = ACCENT,
		BorderSizePixel = 0,
		Text = "LOGIN",
		Font = Enum.Font.GothamBold,
		TextSize = 12,
		TextColor3 = Color3.fromRGB(255, 255, 255),
		AutoButtonColor = false,
	}, win)
	mk("UICorner", { CornerRadius = UDim.new(0, 10) }, login)

	local getKey = mk("TextButton", {
		Name = "GetKey",
		Size = UDim2.new(1, -32, 0, 36),
		Position = UDim2.fromOffset(16, 234),
		BackgroundColor3 = CARD,
		BorderSizePixel = 0,
		Text = "AMBIL KEY",
		Font = Enum.Font.GothamBold,
		TextSize = 11,
		TextColor3 = Color3.fromRGB(255, 157, 160),
		AutoButtonColor = false,
	}, win)
	mk("UICorner", { CornerRadius = UDim.new(0, 10) }, getKey)
	mk("UIStroke", { Color = STROKE, Thickness = 1, Transparency = 0.3 }, getKey)

	mk("TextLabel", {
		Size = UDim2.new(1, -32, 0, 26),
		Position = UDim2.fromOffset(16, 280),
		BackgroundTransparency = 1,
		Text = "Key tersimpan otomatis di perangkat ini. 1 key = 1 perangkat.",
		Font = Enum.Font.GothamMedium,
		TextSize = 10,
		TextColor3 = Color3.fromRGB(120, 106, 108),
		TextXAlignment = Enum.TextXAlignment.Left,
		TextWrapped = true,
	}, win)

	local STATUS_COLORS = {
		ok = Color3.fromRGB(120, 220, 150),
		err = Color3.fromRGB(255, 140, 143),
		info = DIM,
	}

	local function setStatus(text, color)
		status.Text = tostring(text or "")
		local c = color
		if type(c) == "string" then
			c = STATUS_COLORS[c]
		end
		if typeof(c) == "Color3" then
			status.TextColor3 = c
		end
	end

	local busy = false
	local function setBusy(v)
		busy = v
		login.Text = v and "MEMERIKSA..." or "LOGIN"
		login.BackgroundTransparency = v and 0.45 or 0
		login.AutoButtonColor = false
	end

	local function doLogin()
		if busy then
			return
		end
		local key = trim(box.Text)
		if key == "" then
			setStatus("Key masih kosong", Color3.fromRGB(255, 140, 143))
			return
		end
		setBusy(true)
		setStatus("Menghubungi server...", DIM)
		task.spawn(function()
			local ok, err = pcall(onLogin, key, function(text, kind)
				if kind == "ok" then
					setStatus(text, Color3.fromRGB(120, 220, 150))
				elseif kind == "err" then
					setStatus(text, Color3.fromRGB(255, 140, 143))
				else
					setStatus(text, DIM)
				end
			end)
			if not ok then
				setStatus("Error: " .. tostring(err), Color3.fromRGB(255, 140, 143))
			end
			setBusy(false)
		end)
	end

	login.MouseEnter:Connect(function()
		if not busy then
			login.BackgroundColor3 = ACCENT_HOVER
		end
	end)
	login.MouseLeave:Connect(function()
		login.BackgroundColor3 = ACCENT
	end)
	login.MouseButton1Click:Connect(doLogin)
	box.FocusLost:Connect(function(enter)
		if enter then
			doLogin()
		end
	end)
	getKey.MouseButton1Click:Connect(function()
		if type(onGetKey) == "function" then
			pcall(onGetKey, setStatus)
		end
	end)
	closeBtn.MouseButton1Click:Connect(function()
		pcall(function()
			gui:Destroy()
		end)
	end)

	return {
		destroy = function()
			pcall(function()
				gui:Destroy()
			end)
		end,
		setStatus = setStatus,
		setBusy = setBusy,
		setKey = function(k)
			box.Text = tostring(k or "")
			refreshMask()
		end,
	}
end

-- ---------- MAIN FLOW ----------
local function start(source)
	local ok, err = runMain(source)
	if not ok then
		say("gagal jalan:", err)
	end
end

local function main()
	say("loader v" .. LOADER_VER .. " mulai, placeId=" .. tostring(game.PlaceId))
	if API_BASE == "" or API_BASE:find("YOURNAME", 1, true) then
		say("API_BASE belum diatur di loader! Build ulang: python pumba_publish_build.py --api https://<worker-url>")
		return
	end
	local hwid = getHwid()
	local saved = trim(readSafe(KEY_FILE))
	local holder = { ui = nil }

	local function doLogin(key, setStatus)
		local src, reason, message = fetchScript(key, hwid)
		if src then
			writeSafe(KEY_FILE, key)
			setStatus("Key valid, memuat script...", "ok")
			if holder.ui then
				holder.ui.destroy()
				holder.ui = nil
			end
			task.wait(0.2)
			start(src)
			return
		end
		if reason == "invalid_key" or reason == "expired" or reason == "banned" then
			clearSavedKey()
		end
		setStatus(reasonText(reason, message), "err")
	end

	local function onGetKey(setStatus)
		local url = tostring(GET_KEY_URL or "")
		-- coba ambil dari server (bisa diubah dari admin panel tanpa build ulang)
		local raw = getText("/config")
		if raw then
			pcall(function()
				local data = HttpService:JSONDecode(raw)
				if type(data) == "table" then
					local remote = tostring(data.get_key_url or data.discord_url or "")
					if remote ~= "" then
						url = remote
					end
				end
			end)
		end
		if url == "" then
			setStatus("Link pembelian belum diatur admin", "err")
			return
		end
		local copied = false
		pcall(function()
			if type(setclipboard) == "function" then
				setclipboard(url)
				copied = true
			end
		end)
		if copied then
			setStatus("Link disalin ke clipboard: " .. url, "ok")
		else
			setStatus("Ambil key di: " .. url, "info")
		end
	end

	-- UI dibuat DULU (instan) biar nggak nunggu jaringan di main thread.
	-- Login pakai key tersimpan dijalankan di task.spawn, jadi UI langsung
	-- tampil dengan status "Memeriksa key tersimpan..." lalu lanjut sendiri.
	local startStatus = saved ~= "" and "Memeriksa key tersimpan..." or "Key belum dimasukkan"
	holder.ui = buildKeyUI(saved, startStatus, doLogin, onGetKey)
	if holder.ui == nil then
		say("gagal membuat UI key")
		return
	end

	if saved == "" then
		return
	end

	task.spawn(function()
		local src, reason, message = fetchScript(saved, hwid)
		if src then
			say("key tersimpan valid, jalanin script")
			writeSafe(KEY_FILE, saved)
			if holder.ui then
				holder.ui.setStatus("Key valid, memuat script...", "ok")
				task.wait(0.15)
				holder.ui.destroy()
				holder.ui = nil
			end
			start(src)
			return
		end
		say("key tersimpan ditolak:", tostring(reason), tostring(message))
		local msg = reasonText(reason, message)
		if reason == "invalid_key" or reason == "expired" or reason == "banned" then
			clearSavedKey()
			if holder.ui then
				holder.ui.setKey("")
			end
		end
		if holder.ui then
			holder.ui.setStatus(msg, Color3.fromRGB(255, 140, 143))
		end
	end)
end

local ok, err = pcall(main)
if not ok then
	say("error:", err)
end
