# Little Ledger setup

Little Ledger is a static PWA hosted free on GitHub Pages. Expenses are stored on the device and can sync to a visible JSON file in your Google Drive. The Drive file is named **Little Ledger expenses.json**.

## 1. Publish the app on GitHub Pages for free

1. Create a **public** repository on GitHub. GitHub Pages is free for public repositories.
2. Upload the contents of this folder (the files inside `expense-tracker-pwa`, not the enclosing folder) to the repository's top level.
3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment**, select **Deploy from a branch**. Choose the `main` branch and `/(root)`, then save.
5. Wait for GitHub Pages to publish the site. Its address will look like `https://YOUR-USERNAME.github.io/REPOSITORY-NAME/`.

Do not upload your expense JSON, OAuth client secret, passwords, or tokens to the repository. The app code is public, but the app stores expenses in your browser and your private Drive file.

## 2. Connect Google Drive

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create a project.
2. In **APIs & Services → Library**, enable **Google Drive API**.
3. In **Google Auth Platform**, configure the consent screen. Choose **External** for a personal Google account, add your own account as a test user, and save.
4. Under **Clients**, create an OAuth client with application type **Web application**.
5. Add your GitHub Pages **origin** under **Authorized JavaScript origins**. For example, if the site is `https://YOUR-USERNAME.github.io/REPOSITORY-NAME/`, enter `https://YOUR-USERNAME.github.io` (no repository path). Do not add a redirect URL.
6. Copy the client ID. In Little Ledger, open **Settings**, paste the ID, and save.
7. Press **Connect Drive**, choose your Google account, and allow the requested Drive file permission.

The app requests `drive.file`, which is limited to files created by or explicitly opened with this app. It creates one readable JSON file in the visible **My Drive** area, so you can find, download, or delete your expense data yourself.

## 3. Use it on your devices

Open the same published address on your Mac, iPhone, and Android. Connect Drive on each device. On iPhone, use Safari's **Share → Add to Home Screen**. On Android, use Chrome's **⋮ → Install app** or **Add to Home screen**. On Mac, use your browser's install option if available, or bookmark the page.

New expenses sync to Drive while the app is open and connected. The app also keeps a local copy on each device and continues to work offline. After opening it on a new device, connect Drive to load the latest saved data. Google access tokens expire periodically; tap **Reconnect Drive** when asked. The app requests the already approved access without forcing the consent screen each time. Your approval is remembered by Google in that browser, but each device/browser may need to connect once.

The app has separate **Overview**, **Expenses**, and **Breakdown** screens. Expenses can be searched and filtered by month, category, and payment method. Open any expense and choose **Edit** to change its details.

## Notes

- The app defaults to INR; change currency in **Settings**.
- In **Settings**, rename or remove categories, add categories, add comma-separated subcategories, and edit payment method names. Changes sync with your Drive backup when connected.
- Google OAuth consent configuration may show a testing/unverified warning because this is your personal app. You can proceed with your own test account.
- Keep the CSV export as an additional backup if the records are important to you.
- The Google client ID is public configuration and is safe to keep in the app. The app never stores your Google password or access token in local storage.
