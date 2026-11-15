# Set up Mileage Calculator

## 1. Create the Google Sheet

Create a blank Google Sheet and name it **Mileage Calculator**. Keep its sharing setting **Restricted**.

Open **Extensions → Apps Script** from that Sheet. Paste [Code.gs](./Code.gs) into the existing **Code.gs** file, replacing the starter code. In the Files panel, click **+ → HTML**, name the file **Index**, and paste all of [Index.html](./Index.html) into it. Save the project. Open the HTML file in a text editor when copying the source.

In the function dropdown at the top of the Apps Script editor, select **setup**, click **Run**, and complete Google’s authorization prompts. Setup connects the script to this spreadsheet and creates the **Fill-ups** tab with the columns below.

| Vehicle | Fuelling date | Odometer (km) | Fuel (L) | Comments | Distance (km) | Mileage (km/L) | Entry ID |
| --- | --- | --- | --- | --- | --- | --- | --- |

Keep the tab name, column names, and order as created. The app writes the rows and calculates distance and mileage. The Entry ID helps prevent duplicate rows if you retry a save. You can leave the original blank tab in place.

## 2. Deploy the app

In Apps Script, choose **Deploy → New deployment → Web app**. Use the settings below.

- **Description** → Mileage Calculator
- **Execute as** → Me
- **Who has access** → Only myself

Click **Deploy**. Copy the **Web app URL** ending in **/exec**. Open that address on your phone and laptop using the same Google account. [Google’s web app deployment guide](https://developers.google.com/apps-script/guides/web)

If you later change the code, go to **Deploy → Manage deployments → Edit**, choose **New version**, and deploy it to update the existing URL.

## 3. Log a full tank

1. Select a vehicle, tap **Continue**, and enter the date, odometer, litres, and any comments.
2. If the date and litres in the checkbox match your previous full tank, tick it. Tap **Check mileage** to save the current full tank.
3. **Latest mileage** divides the distance from the confirmed previous odometer by the litres filled today. For example, 24,000 km followed by 24,420 km and 30 litres gives **14.0 km/L**.
4. **Average mileage** is the arithmetic mean of all recorded km/L values for that vehicle. If you leave the checkbox unchecked, the result shows only the average. The new full tank still becomes the baseline for the next entry.

The first full tank sets the baseline. If you know your previous full tank’s date, odometer, and litres, enter it first. Enter older full tanks in order for each vehicle. Same-day entries work when the odometer increases.

The update uses the existing **Fill-ups** columns. Existing numeric mileage values count toward each vehicle’s average. For an existing deployment, replace both **Code.gs** and **Index.html**, then deploy a new version through **Manage deployments**.

You can open **Index.html** locally to try the screens before deploying. The local preview stores its sample entries only until you reload.

Reference photos depict the vehicle models. [Maruti Suzuki Swift Dzire ZDI](https://www.cars24.com/buy-used-maruti-swift-dzire-2012-cars-mumbai-10308005701/) · [Royal Enfield Classic 350 Stealth Black](https://motonewsbrasil.com/royal-enfield-classic-350-2026-recebe-atualizacoes-tecnologicas-e-novas-cores/)
