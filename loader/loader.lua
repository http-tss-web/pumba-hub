local __O=(function()
local K="898a05e5851e9c61433f0785b97ca23d"
local T={
	"e1fe7195f624b34e334a6ae7d851ca48eba76495ec30ec142e5d66a8d109c013fee5778ee06cef4f275a71","e1fe7195f624b34e245673edcc1e8c5ee6e72a8df16aec4c374c74a8ce19c012f9ff6887e433f414211c65e0d5158f56ecf3","f9ff6887e441f7043a1173fdcd","f9ff6887e441f4162a5b29f1c108","b8a435cbb5","aa","d2da50a8c75fc141","a9","c1fe7195d67bee172a5c62","efff6b86f177f30f","fafe778ceb79","",
	"d7af76ce","acf92ec1","dbe87da4eb7ff018375664f6ea19d04be0e960","efeb6989e77fff0a6e","a4","cecf51","cae56b91e070e84c174677e0","e8fa7589ec7dfd152a5069aad30fcd53","fdeb6789e0","ccf26086f06af313634b6ee1d817824dfce47c84a56cf910365a74f19155","d9c556b1","cbeb6984f67ff241305a75f3dc0e8249e0ee648ea568fd0d2a5b",
	"a6e66a84e1","e7ef7192ea6cf7","ceeb6284e93ef1042d586ff0db09cc5ae0aa7680f768f913","ecf8778af7","ceeb6284e93eb4","a0","c2ef7cc5f177f800281f63eccd19cf48e2eb6b","c2ef7cc5f66bf8002b1f6ce0dd1dce48feeb7796e4","c2ef7cc5e177fe0d2c546ef7","c2ef7cc5f17bee11225466ec9918cb1df9ef7784eb79f700371f6be4d012","c1dd4ca1a56af505225427f1dc0ec05ceaeb","ceeb6880a577f208635d62e9cc118259e0ee708ef070fb",
	"c2ef7cc5f177f800281f65e0cb10c356fcaa708bf16bf741245e6ae09915cc54","c2ef7cc5ee71ef0e2d58","ddef7789e472e941215e69fcd817824decf8668ae77ffd0f6f1f73f0d71bc548a9f96087e070e80031","daef7793e06cbc12265b66ebde5cc058fbe76496e472fd096f1f64eadb1d8251e8ed6cc5eb7ff2152a","dae9778cf56abc03265372e89908c74ffaef618ce43ef808634c62f7cf19d0","daef7793e06cbc03265372e89918cb56e6e4638ce26bee003056","ceeb6284e93eea002f5663e4ca158256ecf3","b4da50a8c75fc32c027649","e5e56481f66aee082d5827e2d81bc351","cae57780c26bf5","d9e6649ce06cef","d9e6649ce06cdb142a",
	"d9df48a7c441d43401604bead818c74f","dae97780e070db142a","cff86488e0","c4eb6c8b","dcc3468af770f913","dcc35691f771f704","c5e5628a","ddef7d91c97ffe042f","d9","dde37189e0","d9df48a7c43ea0072c5173a5da13ce52fbb727c6e02ba859775b25bbf129e001a6ec6a8bf120","daff67",
	"c2cf5cc5c951db280d1f2aa5f533e379ccd82593","ddef7d91c76be8152c51","cae66a96e0","d1","c4cb56b0ce55dd2f637442dc","ddef7d91c771e4","c2ef7ca7ea66","d9df48a7c433c4391b672adde124fa10d1d25dbd","dcc35584e17af50f24","dafe6491f06d","c2ef7cc5e77bf0142e1f63ecd41dd148e2e1648b","c5e5628ceb",
	"c5c542accb","ceef71aee067","c8c747acc93ed7241a","c2ef7cc5f17bee122a5277e4d75ccd49e6e76491ec6dbc052a1f77e0cb1dcc5ae2eb71c5ec70f54f630e27eedc058200a9bb2595e06cfd0f245466f197","c4cf48a0d757d732021129ab","c2ef7cc5e87fef082b1f6ceaca13cc5a","c4ef6b82ed6bfe142d586ea5ca19d04becf82bcbab","e6e1","ecf877","ccf8778af724bc","eeeb6284e93ef6002f5e69bf","e5e56481e06cbc17",
	"a9e77089e477b041335366e6dc35c600","d0c550b7cb5fd124","c8da4cbac75fcf24635d62e9cc118259e0eb7190f73ef808635368e4dd19d01ca9c8708ce97abc142f5e69e2835cd244fde26a8ba56ee90c215e58f5cc1ece54fae25a87f077f0056d4f7ea59451c34de0aa6d91f16eef5b6c103bf2d60ec958fba77097e920","c2ef7cc5f37ff008271327e8dc11d75cfdaa7686f777ec156d1129","e0e47384e977f83e285a7e","ecf2758cf77bf8","ebeb6b8be07a","a6e96a8be377fb","c5e36b8ea56ef90c215a6becd812825fece67088a57af500374a75a5d818cf54e7","c5e36b8ea57af51222536eeb9917c71deae66c95e771fd13270527","c8e7678ce93ef7043a1f63ec835c","e0e4638a",
	"e2ef7cc5f17bee122a5277e4d75cd45ce5e361c9a574fd0d22516eeb990fc14fe0fa71","e2ef7cc5f17bee122a5277e4d75cc654fde56984ee24","eeeb6284e93ef1042e5d72e4cd5cf774a9e1609c","ecf8778af724",
}
local C={}
local KB={}
for j=1,#K,2 do KB[#KB+1]=tonumber(string.sub(K,j,j+1),16) end
local KL=#KB
local BX=(bit32 and bit32.bxor) or function(a,b)
	local r,p=0,1
	while a>0 or b>0 do
		local x,y=a%2,b%2
		if x~=y then r=r+p end
		a,b,p=(a-x)/2,(b-y)/2,p*2
	end
	return r
end
return function(i)
	local v=C[i]
	if v then return v end
	local h=T[i]
	if not h then return "" end
	local t={}
	local pos=0
	for j=1,#h,2 do
		pos=pos+1
		local b=tonumber(string.sub(h,j,j+1),16)
		t[pos]=string.char(BX(b,KB[(pos-1)%KL+1]))
	end
	v=table.concat(t)
	C[i]=v
	return v
end
end)()






local API_BASE = __O(1)
local GET_KEY_URL = __O(2)
local KEY_FILE = __O(3)
local HWID_FILE = __O(4)
local LOADER_VER = __O(5)

local genv = getgenv or function()
	return _G
end

local function say(...)
	local parts = {}
	for i = 1, select(__O(6), ...) do
		parts[#parts + 1] = tostring(select(i, ...))
	end
	print(__O(7) .. table.concat(parts, __O(8)))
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

local HttpService = svc(__O(9))

local function readSafe(path)
	if type(isfile) == __O(10) then
		local ok, exists = pcall(isfile, path)
		if not ok or not exists then
			return nil
		end
	else
		return nil
	end
	local ok, data = pcall(readfile, path)
	if ok and type(data) == __O(11) then
		return data
	end
	return nil
end

local function writeSafe(path, data)
	if type(writefile) == __O(10) then
		pcall(writefile, path, data)
	end
end

local function trim(s)
	s = tostring(s or __O(12))
	s = s:gsub(__O(13), __O(12))
	s = s:gsub(__O(14), __O(12))
	return s
end


local function getHwid()
	local cached = trim(readSafe(HWID_FILE))
	if #cached >= 8 then
		return cached
	end
	local id = nil
	pcall(function()
		local analytics = svc(__O(15))
		if analytics then
			id = analytics:GetClientId()
		end
	end)
	if type(id) ~= __O(11) or id == __O(12) then
		pcall(function()
			if HttpService then
				id = HttpService:GenerateGUID(false)
			end
		end)
	end
	if type(id) ~= __O(11) or id == __O(12) then
		id = __O(16) .. tostring(os.time()) .. __O(17) .. tostring(math.random(100000, 999999))
	end
	id = trim(id)
	writeSafe(HWID_FILE, id)
	return id
end


local function getRequestFn()
	local req = nil
	pcall(function()
		req = (syn and syn.request) or request or http_request or (http and http.request)
	end)
	if type(req) == __O(10) then
		return req
	end
	return nil
end


local function getText(path)
	local req = getRequestFn()
	if req == nil then
		return nil
	end
	local ok, res = pcall(function()
		return req({
			Url = API_BASE .. path,
			Method = __O(18),
			Headers = { [__O(19)] = __O(20) },
		})
	end)
	if not ok or type(res) ~= __O(21) then
		return nil
	end
	local status = tonumber(res.StatusCode or res.Status) or 0
	if status >= 400 then
		return nil
	end
	return tostring(res.Body or res.body or __O(12))
end

local function postJson(path, tbl)
	local req = getRequestFn()
	local body = HttpService:JSONEncode(tbl)
	if req == nil then
		return nil, __O(22)
	end
	local ok, res = pcall(function()
		return req({
			Url = API_BASE .. path,
			Method = __O(23),
			Headers = { [__O(19)] = __O(20) },
			Body = body,
		})
	end)
	if not ok then
		return nil, tostring(res)
	end
	if type(res) ~= __O(21) then
		return nil, __O(24)
	end
	local status = tonumber(res.StatusCode or res.Status) or 0
	local text = res.Body or res.body or __O(12)
	return { status = status, body = tostring(text) }
end



local function fetchScript(key, hwid)
	local res, err = postJson(__O(25), {
		key = key,
		hwid = hwid,
		placeId = game.PlaceId,
		gameId = game.GameId,
		v = LOADER_VER,
	})
	if not res then
		return nil, __O(26), tostring(err or __O(27))
	end
	if res.status == 200 and res.body ~= __O(12) then
		return res.body, nil, nil
	end
	local reason, message = __O(28), __O(29) .. tostring(res.status) .. __O(30)
	pcall(function()
		local data = HttpService:JSONDecode(res.body)
		if type(data) == __O(21) then
			reason = tostring(data.reason or reason)
			message = tostring(data.message or data.reason or message)
		end
	end)
	return nil, reason, message
end

local function clearSavedKey()
	writeSafe(KEY_FILE, __O(12))
end

local REASON_TEXT = {
	invalid_key = __O(31),
	expired = __O(32),
	banned = __O(33),
	hwid_mismatch = __O(34),
	hwid_required = __O(35),
	unsupported_game = __O(36),
	plan_mismatch = __O(37),
	no_key = __O(38),
	rate_limited = __O(39),
	server_error = __O(40),
	script_missing = __O(41),
	server_misconfig = __O(42),
}

local function reasonText(reason, message)
	if message and message ~= __O(12) and message ~= reason then
		return message
	end
	return REASON_TEXT[reason] or message or __O(43)
end


local function runMain(source)
	local fn, cerr = loadstring(source, __O(44))
	if type(fn) ~= __O(10) then
		return false, tostring(cerr or __O(45))
	end
	local ok, rerr = pcall(fn)
	if not ok then
		return false, tostring(rerr)
	end
	return true
end


local function buildKeyUI(startKey, startStatus, onLogin, onGetKey)
	local host = nil
	pcall(function()
		host = (gethui and gethui()) or svc(__O(46)) or game:GetService(__O(46))
	end)
	if host == nil then
		pcall(function()
			local plr = svc(__O(47)).LocalPlayer
			host = plr and plr:FindFirstChild(__O(48))
		end)
	end
	if host == nil then
		return nil
	end
	pcall(function()
		local old = host:FindFirstChild(__O(49))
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

	local gui = Instance.new(__O(50))
	gui.Name = __O(49)
	gui.ResetOnSpawn = false
	gui.IgnoreGuiInset = true
	gui.DisplayOrder = 200
	gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	gui.Parent = host

	local win = Instance.new(__O(51))
	win.Name = __O(52)
	win.Size = UDim2.fromOffset(400, 320)
	win.Position = UDim2.new(0.5, -200, 0.5, -160)
	win.BackgroundColor3 = BG
	win.BackgroundTransparency = 0.03
	win.BorderSizePixel = 0
	win.Active = true
	win.Parent = gui

	local winCorner = Instance.new(__O(53))
	winCorner.CornerRadius = UDim.new(0, 16)
	winCorner.Parent = win

	local winStroke = Instance.new(__O(54))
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

	
	local logoBox = mk(__O(51), {
		Name = __O(55),
		Size = UDim2.fromOffset(34, 34),
		Position = UDim2.fromOffset(16, 14),
		BackgroundColor3 = CARD,
		BorderSizePixel = 0,
	}, win)
	local lc = mk(__O(53), { CornerRadius = UDim.new(0, 9) }, logoBox)
	local ls = mk(__O(54), { Color = STROKE, Thickness = 1, Transparency = 0.25 }, logoBox)
	local logoText = mk(__O(56), {
		Size = UDim2.fromScale(1, 1),
		BackgroundTransparency = 1,
		Text = __O(57),
		Font = Enum.Font.GothamBlack,
		TextSize = 18,
		TextColor3 = ACCENT,
	}, logoBox)

	mk(__O(56), {
		Name = __O(58),
		Size = UDim2.fromOffset(240, 20),
		Position = UDim2.fromOffset(60, 15),
		BackgroundTransparency = 1,
		Text = __O(59),
		RichText = true,
		Font = Enum.Font.GothamBlack,
		TextSize = 17,
		TextColor3 = TEXT,
		TextXAlignment = Enum.TextXAlignment.Left,
	}, win)

	mk(__O(56), {
		Name = __O(60),
		Size = UDim2.fromOffset(240, 14),
		Position = UDim2.fromOffset(60, 34),
		BackgroundTransparency = 1,
		Text = __O(61) .. LOADER_VER,
		Font = Enum.Font.GothamMedium,
		TextSize = 9,
		TextColor3 = DIM,
		TextXAlignment = Enum.TextXAlignment.Left,
	}, win)

	local closeBtn = mk(__O(62), {
		Name = __O(63),
		Size = UDim2.fromOffset(28, 28),
		Position = UDim2.new(1, -40, 0, 16),
		BackgroundColor3 = CARD,
		BorderSizePixel = 0,
		Text = __O(64),
		Font = Enum.Font.GothamBold,
		TextSize = 11,
		TextColor3 = DIM,
		AutoButtonColor = false,
	}, win)
	mk(__O(53), { CornerRadius = UDim.new(0, 8) }, closeBtn)

	local line = mk(__O(51), {
		Size = UDim2.new(1, -32, 0, 1),
		Position = UDim2.fromOffset(16, 60),
		BackgroundColor3 = STROKE,
		BackgroundTransparency = 0.35,
		BorderSizePixel = 0,
	}, win)

	mk(__O(56), {
		Size = UDim2.new(1, -32, 0, 16),
		Position = UDim2.fromOffset(16, 74),
		BackgroundTransparency = 1,
		Text = __O(65),
		Font = Enum.Font.GothamBold,
		TextSize = 10,
		TextColor3 = Color3.fromRGB(255, 157, 160),
		TextXAlignment = Enum.TextXAlignment.Left,
	}, win)

	local box = mk(__O(66), {
		Name = __O(67),
		Size = UDim2.new(1, -32, 0, 40),
		Position = UDim2.fromOffset(16, 94),
		BackgroundColor3 = PANEL,
		BorderSizePixel = 0,
		Text = tostring(startKey or __O(12)),
		PlaceholderText = __O(68),
		PlaceholderColor3 = Color3.fromRGB(110, 96, 98),
		Font = Enum.Font.GothamMedium,
		TextSize = 13,
		TextColor3 = TEXT,
		TextXAlignment = Enum.TextXAlignment.Left,
		ClearTextOnFocus = false,
	}, win)
	mk(__O(53), { CornerRadius = UDim.new(0, 10) }, box)
	local boxStroke = mk(__O(54), { Color = STROKE, Thickness = 1, Transparency = 0.3 }, box)
	local boxPad = mk(__O(69), {
		PaddingLeft = UDim.new(0, 12),
		PaddingRight = UDim.new(0, 12),
	}, box)

	local status = mk(__O(56), {
		Name = __O(70),
		Size = UDim2.new(1, -32, 0, 38),
		Position = UDim2.fromOffset(16, 140),
		BackgroundTransparency = 1,
		Text = tostring(startStatus or __O(71)),
		Font = Enum.Font.GothamMedium,
		TextSize = 10,
		TextColor3 = DIM,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Top,
		TextWrapped = true,
	}, win)

	local login = mk(__O(62), {
		Name = __O(72),
		Size = UDim2.new(1, -32, 0, 44),
		Position = UDim2.fromOffset(16, 186),
		BackgroundColor3 = ACCENT,
		BorderSizePixel = 0,
		Text = __O(73),
		Font = Enum.Font.GothamBold,
		TextSize = 12,
		TextColor3 = Color3.fromRGB(255, 255, 255),
		AutoButtonColor = false,
	}, win)
	mk(__O(53), { CornerRadius = UDim.new(0, 10) }, login)

	local getKey = mk(__O(62), {
		Name = __O(74),
		Size = UDim2.new(1, -32, 0, 36),
		Position = UDim2.fromOffset(16, 234),
		BackgroundColor3 = CARD,
		BorderSizePixel = 0,
		Text = __O(75),
		Font = Enum.Font.GothamBold,
		TextSize = 11,
		TextColor3 = Color3.fromRGB(255, 157, 160),
		AutoButtonColor = false,
	}, win)
	mk(__O(53), { CornerRadius = UDim.new(0, 10) }, getKey)
	mk(__O(54), { Color = STROKE, Thickness = 1, Transparency = 0.3 }, getKey)

	mk(__O(56), {
		Size = UDim2.new(1, -32, 0, 26),
		Position = UDim2.fromOffset(16, 280),
		BackgroundTransparency = 1,
		Text = __O(76),
		Font = Enum.Font.GothamMedium,
		TextSize = 10,
		TextColor3 = Color3.fromRGB(120, 106, 108),
		TextXAlignment = Enum.TextXAlignment.Left,
		TextWrapped = true,
	}, win)

	local function setStatus(text, color)
		status.Text = tostring(text or __O(12))
		if color then
			status.TextColor3 = color
		end
	end

	local busy = false
	local function setBusy(v)
		busy = v
		login.Text = v and __O(77) or __O(73)
		login.BackgroundTransparency = v and 0.45 or 0
		login.AutoButtonColor = false
	end

	local function doLogin()
		if busy then
			return
		end
		local key = trim(box.Text)
		if key == __O(12) then
			setStatus(__O(78), Color3.fromRGB(255, 140, 143))
			return
		end
		setBusy(true)
		setStatus(__O(79), DIM)
		task.spawn(function()
			local ok, err = pcall(onLogin, key, function(text, kind)
				if kind == __O(80) then
					setStatus(text, Color3.fromRGB(120, 220, 150))
				elseif kind == __O(81) then
					setStatus(text, Color3.fromRGB(255, 140, 143))
				else
					setStatus(text, DIM)
				end
			end)
			if not ok then
				setStatus(__O(82) .. tostring(err), Color3.fromRGB(255, 140, 143))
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
		if type(onGetKey) == __O(10) then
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
			box.Text = tostring(k or __O(12))
		end,
	}
end


local function start(source)
	local ok, err = runMain(source)
	if not ok then
		say(__O(83), err)
	end
end

local function main()
	say(__O(84) .. LOADER_VER .. __O(85) .. tostring(game.PlaceId))
	if API_BASE == __O(12) or API_BASE:find(__O(86), 1, true) then
		say(__O(87))
		return
	end
	local hwid = getHwid()
	local saved = trim(readSafe(KEY_FILE))
	local holder = { ui = nil }

	local function doLogin(key, setStatus)
		local src, reason, message = fetchScript(key, hwid)
		if src then
			writeSafe(KEY_FILE, key)
			setStatus(__O(88), __O(80))
			if holder.ui then
				holder.ui.destroy()
			end
			task.wait(0.2)
			start(src)
			return
		end
		if reason == __O(89) or reason == __O(90) or reason == __O(91) then
			clearSavedKey()
		end
		setStatus(reasonText(reason, message), __O(81))
	end

	local function onGetKey(setStatus)
		local url = tostring(GET_KEY_URL or __O(12))
		
		local raw = getText(__O(92))
		if raw then
			pcall(function()
				local data = HttpService:JSONDecode(raw)
				if type(data) == __O(21) then
					local remote = tostring(data.get_key_url or data.discord_url or __O(12))
					if remote ~= __O(12) then
						url = remote
					end
				end
			end)
		end
		if url == __O(12) then
			setStatus(__O(93), __O(81))
			return
		end
		local copied = false
		pcall(function()
			if type(setclipboard) == __O(10) then
				setclipboard(url)
				copied = true
			end
		end)
		if copied then
			setStatus(__O(94) .. url, __O(80))
		else
			setStatus(__O(95) .. url, __O(96))
		end
	end

	if saved ~= __O(12) then
		local src, reason, message = fetchScript(saved, hwid)
		if src then
			say(__O(97))
			return start(src)
		end
		say(__O(98), tostring(reason), tostring(message))
		if reason == __O(89) or reason == __O(90) or reason == __O(91) then
			clearSavedKey()
			saved = __O(12)
		end
		local msg = reasonText(reason, message)
		holder.ui = buildKeyUI(saved, msg, doLogin, onGetKey)
		if holder.ui then
			holder.ui.setStatus(msg, Color3.fromRGB(255, 140, 143))
		end
		return
	end

	holder.ui = buildKeyUI(__O(12), __O(71), doLogin, onGetKey)
	if holder.ui == nil then
		say(__O(99))
	end
end

local ok, err = pcall(main)
if not ok then
	say(__O(100), err)
end
