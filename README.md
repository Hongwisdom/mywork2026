# 協會地理位置搜尋與管理系統

## 啟動

1. 在 VS Code 開啟此資料夾，安裝並啟用 **Live Server** 擴充套件。
2. 在 `index.html` 按右鍵，選擇 **Open with Live Server**。
3. 預設資料由 `data/associations.json` 載入；請使用 HTTP 網址（Live Server），不要直接用 `file://` 開啟。

原始活頁簿 `自己回收箱.xlsx` 僅保留在本機，不會上傳到 GitHub。網站使用從活頁簿第一個工作表匯出的 `data/associations.json`，目前共有 77 筆。

## 目前頁面規格

- 頁面由上而下依序為單一搜尋框、行政區／里別／團體連動篩選、搜尋結果、Google 地圖及街景圖。
- 螢幕寬度足夠時以列表列式顯示搜尋結果；較窄螢幕改用卡片，手機使用單欄卡片。
- 搜尋純數字時比對「編號」及「新編號」的部分內容；輸入文字時比對「位置」地址。
- 篩選條件互相連動，選擇行政區、里別或團體後，其他選項只會保留仍有資料的值。
- 地圖標記依團體固定使用顏色及圖案；選取資料後會同步顯示對應座標附近的 Google Street View。

## Google Maps API 金鑰

1. 在 Google Cloud Console 建立專案並啟用 **Maps JavaScript API**，設定帳單及 API 金鑰。
2. 公開儲存庫不要將金鑰提交到程式碼。到 repository 的 **Settings → Secrets and variables → Actions** 建立名為 `MAPS_API_KEY` 的 repository secret。GitHub Actions 會在部署時將金鑰注入 Pages 成品，原始設定檔仍維持空白。
3. 如需使用自有地圖樣式 ID，將 `googleMapsMapId` 改為該 Map ID。預設使用 `DEMO_MAP_ID` 以支援 Advanced Markers。

在 **Settings → Pages** 將部署來源設為 **GitHub Actions**。Push 到 `main` 後會自動部署；也可從 Actions 手動執行工作流程。未設定 secret 時部署會明確失敗。

注意：Actions secret 可避免金鑰存進 Git，但地圖 API 金鑰最終仍會出現在瀏覽器下載的靜態網頁中。請在 Google Cloud Console 將金鑰限制為 Maps JavaScript API，並設定網站 HTTP referrer（例如 `https://hongwisdom.github.io/*`）。不要使用已在聊天或其他公開地方貼出的金鑰。

## 資料欄位

網站資料由活頁簿的「編號、新編號、行政區、里別、位置、位置備註、團體、座標」欄位建立。座標拆分為緯度與經度；來源 `.xlsx` 不會放入 GitHub。
