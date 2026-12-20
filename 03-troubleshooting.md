# Troubleshooting

**The Actions tab shows no run.**
The `.github/workflows/build-apk.yml` file is missing. See "If `.github` is missing" in 01-START-HERE.md. Then go to Actions > Build Android APK > Run workflow.

**The build has a red cross.**
Click the failed run, click the red step, and read the last lines. Common causes:
- Files were uploaded inside an extra folder. `package.json` must be at the top level of the repository, not inside another folder.
- `www/index.html` is missing. Re-upload the `www` folder.

**"Resource not accessible by integration" at the Releases step.**
Go to repository **Settings > Actions > General > Workflow permissions**, choose **Read and write permissions**, Save, then re-run the workflow. (You can still download the APK from the run's Artifacts in the meantime.)

**There is no Releases section.**
It appears after the first successful build. Refresh the page.

**Phone says "App not installed".**
Uninstall any older copy first, then install again. Make sure the download finished completely.

**A video plays sound but no picture (or will not play).**
The phone does not support that codec (some .mkv, .avi or HEVC files). Convert it to MP4 (H.264) with a free app such as HandBrake or VLC.

**Audio stops when I switch to another app.**
Android pauses web content in the background on some phones. Keep the app open, or use Pop out for video. In your phone's battery settings, set Rich Media Player to "Unrestricted".

**My playlist is empty after reopening the app.**
Android does not let web apps keep permanent access to your files, so local files must be added again. Online links are remembered. The app does remember where you stopped in each file.
