# How to turn this project into an APK using GitHub

## First, one important fact
GitHub cannot open a ZIP file for you. You must **extract (unzip) the ZIP on your computer first**, then upload the files inside.
After that, GitHub builds the APK **by itself** (using a free tool called GitHub Actions) and gives you a download link.

You need: a free GitHub account, a computer with internet, and an Android phone.
No Android Studio and no coding tools are needed.

---

## Part 1: Unzip the project
1. Find `RichMediaPlayer-Project.zip` on your computer.
2. Right-click it and choose **Extract All** (Windows) or double-click it (Mac).
3. Open the extracted folder. You should see: `www`, `INSTRUCTIONS`, `package.json`, `capacitor.config.json`, `README.md`, `.gitignore` and a hidden folder called `.github`.

> If you cannot see `.github`: on Windows open File Explorer > View > Show > **Hidden items**. On Mac press **Cmd + Shift + .**

## Part 2: Create the GitHub repository
1. Go to https://github.com and sign in (or sign up for free).
2. Click the **+** at the top right, then **New repository**.
3. Repository name: `rich-media-player`
4. Choose **Public** (free APK builds are unlimited for public repositories) or Private (works too, with a monthly free limit).
5. Leave "Add a README" **unticked**.
6. Click **Create repository**.

## Part 3: Upload the project
1. On the new empty repository page, click **uploading an existing file**.
2. Open the extracted folder, select **everything inside it** (not the folder itself), and drag it into the browser window.
   - Make sure `.github`, `www` and `INSTRUCTIONS` all appear in the list of files being uploaded.
3. Wait for the upload to finish, scroll down and click **Commit changes**.

### Check that the build file arrived
In your repository, you should see a folder named `.github`. Open it, then `workflows`, and check that `build-apk.yml` is there.

**If `.github` is missing** (some browsers skip hidden folders):
1. Click **Add file > Create new file**.
2. In the name box type exactly: `.github/workflows/build-apk.yml`
   (typing the slashes creates the folders)
3. Open `INSTRUCTIONS/build-apk.yml.txt` from your computer, copy all of its text, and paste it into the big editor box.
4. Click **Commit changes**.

## Part 4: Let GitHub build the APK
1. Click the **Actions** tab at the top of your repository.
2. If you see a green button saying **I understand my workflows, go ahead and enable them**, click it.
3. You will see a run called **Build Android APK** with a yellow spinning dot. It takes about **4 to 8 minutes**.
4. When it shows a green tick, the APK is ready.
5. If it did not start by itself: click **Build Android APK** on the left, then **Run workflow**, then the green **Run workflow** button.

## Part 5: Download the APK
**Easiest way (Releases page):**
1. On the main page of your repository, look at the right side for **Releases**.
2. Click **Rich Media Player (latest APK)**.
3. Under **Assets**, tap **RichMediaPlayer.apk** to download it.

**Other way (Actions page):**
1. Click **Actions**, then the finished run.
2. Scroll down to **Artifacts** and click **RichMediaPlayer-apk**. This downloads a ZIP containing `RichMediaPlayer.apk`. Extract it.

You can do all of this on your phone's browser too.

## Part 6: Install on your phone
1. Copy `RichMediaPlayer.apk` to your phone (or download it there directly).
2. Tap the file. If Android says it is blocked, tap **Settings** and allow **Install unknown apps** for the app you are using (Chrome or Files).
3. Tap **Install**, then **Open**.
4. Tap **Add files**, pick your videos or songs, and enjoy.

## Updating the app later
Change any file in the repository (for example `www/app.js`) and commit. GitHub rebuilds the APK automatically and replaces the one on the Releases page.
