# 協會地理位置搜尋與管理系統

## 啟動

1. 在 VS Code 開啟此資料夾，安裝並啟用 **Live Server** 擴充套件。
2. 在 `index.html` 按右鍵，選擇 **Open with Live Server**。
3. 預設資料由 `data/associations.json` 載入；請使用 HTTP 網址（Live Server），不要直接用 `file://` 開啟。

原始活頁簿 `舊衣回收箱.xlsx` 未修改。此專案預設資料 JSON 已從其第一個工作表重建，目前共有 77 筆。若要載入另一個活頁簿，按頁首「載入 Excel」並選取檔案，程式會在瀏覽器以 SheetJS 讀取第一個工作表，不會上傳檔案或覆寫原檔。

## Google Maps API 金鑰

1. 在 Google Cloud Console 建立專案並啟用 **Maps JavaScript API**，設定帳單及 API 金鑰。
2. 公開儲存庫不要將金鑰提交到程式碼。到 repository 的 **Settings → Secrets and variables → Actions** 建立名為 `MAPS_API_KEY` 的 repository secret。GitHub Actions 會在部署時將金鑰注入 Pages 成品，原始設定檔仍維持空白。
3. 如需使用自有地圖樣式 ID，將 `googleMapsMapId` 改為該 Map ID。預設使用 `DEMO_MAP_ID` 以支援 Advanced Markers。

在 **Settings → Pages** 將部署來源設為 **GitHub Actions**。Push 到 `main` 後會自動部署；也可從 Actions 手動執行工作流程。未設定 secret 時部署會明確失敗。

注意：Actions secret 可避免金鑰存進 Git，但地圖 API 金鑰最終仍會出現在瀏覽器下載的靜態網頁中。請在 Google Cloud Console 將金鑰限制為 Maps JavaScript API，並設定網站 HTTP referrer（例如 `https://hongwisdom.github.io/*`）。不要使用已在聊天或其他公開地方貼出的金鑰。

## Excel 欄位

目前活頁簿第一個工作表的欄位為「編號、新編號、單位、樣式、範圍、區域、位置、位置備註、區域分類、推拉、合併區里、座標」。程式保留編號文字、將「座標」分解為緯度與經度，並容許無效／缺少座標的資料留在清單中。此檔將「單位」作為協會名稱，將「私人」辨識為私人，其餘列為協會；若新檔使用不同標題，可在 `js/config.js` 的 `columnMapping` 逐欄指定實際標題。

協會標記樣式以協會名稱排序後固定配置，不會因搜尋結果而改變。搜尋條件可交叉套用，點圖例會在目前搜尋結果內再篩選。
