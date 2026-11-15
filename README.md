# Mileage Calculator

Mileage Calculator logs full-tank fuel stops and tracks fuel economy in km/L. It works from a browser on your phone or laptop. Google Apps Script hosts the app, and a private Google Sheet keeps the fuel log in sync.

## Features

- Track the **2012 Maruti Suzuki Swift Dzire ZDI** and **2026 Royal Enfield Classic 350 Stealth Black** separately.
- Record the date, odometer, litres filled, and optional comments.
- See each vehicle’s average mileage and last fill-up mileage side by side.
- Browse the **Fuel log** newest first. The vehicle filter defaults to **All**.

## Try it locally

Open [`outputs/Index.html`](./outputs/Index.html) in a browser. The local preview keeps entries in memory until you reload the page. Use the deployed app to save entries to your Sheet.

## Install and deploy

1. Create a Google Sheet named **Mileage Calculator** and keep its sharing setting **Restricted**.
2. In the Sheet, open **Extensions → Apps Script**. Replace the starter code in **Code.gs** with the contents of [`outputs/Code.gs`](./outputs/Code.gs).
3. In the Apps Script Files panel, click **+ → HTML** and enter `Index` as the name. Open `outputs/Index.html` in a text editor, copy the full source into **Index.html** in Apps Script, and save the project.
4. Select `setup` from the function dropdown and click **Run**. Authorize the script when prompted. This connects the project to the spreadsheet and creates the **Fill-ups** tab. Keep the tab name and column headers as created.
5. Choose **Deploy → New deployment → Web app**. Set **Execute as** to **Me** and **Who has access** to **Only myself**.
6. Click **Deploy**, then bookmark the URL ending in `/exec`. Open it from either device while signed into the deploying Google account. [Google’s deployment guide](https://developers.google.com/apps-script/guides/web)

### Update an existing deployment

Replace both app files in the same Apps Script project and save. Go to **Deploy → Manage deployments**, edit your existing web app, select **New version**, and click **Deploy**. This keeps your existing `/exec` URL and Sheet history. [Google’s guide to updating a deployment](https://developers.google.com/apps-script/concepts/deployments#edit_a_versioned_deployment)

## Log a full tank

1. Select a vehicle and tap **Continue**.
2. Enter the current odometer, litres filled, and fuelling date. Add a comment if helpful.
3. Tick the confirmation box if the displayed date and litres match your previous full tank and you added no fuel in between.
4. Tap **Check mileage** to save the fill-up.

The first full tank sets the starting odometer for that vehicle. If you have the details of an earlier full tank, enter it before newer ones. The app accepts multiple fill-ups on the same date when the odometer increases.

### How mileage is calculated

- **Last fill-up mileage** is the distance from the confirmed previous full tank divided by the litres added at the current fill-up. For example, moving from 24,000 km to 24,420 km and filling 30 L gives **14.0 km/L**.
- **Average mileage** is the arithmetic mean of that vehicle’s recorded km/L readings. Two readings of 14.0 and 18.0 km/L give an average of **16.0 km/L**.
- **Unchecked confirmation** saves the current full tank as the starting point for the next reading. The result shows the existing average. A fill-up without a mileage reading appears with a dash in the log.

## Photo credits

The embedded photos are reference images of the two vehicle models. [Maruti Suzuki Swift Dzire ZDI](https://www.cars24.com/buy-used-maruti-swift-dzire-2012-cars-mumbai-10308005701/) · [Royal Enfield Classic 350 Stealth Black](https://motonewsbrasil.com/royal-enfield-classic-350-2026-recebe-atualizacoes-tecnologicas-e-novas-cores/)
