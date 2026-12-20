# Upload using Git commands (optional, faster for people who use a terminal)

1. Install Git from https://git-scm.com
2. Create an empty repository on GitHub named `rich-media-player` (see 01-START-HERE.md, Part 2).
3. Open a terminal inside the extracted project folder and run:

```
git init
git add .
git commit -m "Rich Media Player"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/rich-media-player.git
git push -u origin main
```

Replace `YOUR-USERNAME` with your GitHub username. When asked to sign in, use a Personal Access Token as the password (GitHub > Settings > Developer settings > Personal access tokens).

Using Git includes the hidden `.github` folder automatically.
After the push, follow Part 4 and Part 5 in 01-START-HERE.md.
