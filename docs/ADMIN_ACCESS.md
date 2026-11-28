# Your admin login for today’s demo

You can run the demo with **one email and one password**. You can skip Twilio, phone numbers and SMS. The email is the name you type when signing in. Tibeb creates a separate demo administrator the first time you sign in successfully. You can manage the review desk and its saved records.

## On your computer

1. In VS Code, open this project. Click **Terminal → New Terminal**.
2. Run `pnpm admin:setup`. Type the email you want to use and press **Enter**.
3. In the VS Code file list, open **.keys → demo-admin.txt**. It contains your email, a generated password and one setting for Vercel. Keep this file private.
4. Run `pnpm dev`. If the website is already running locally, stop that terminal with **Ctrl+C**, then run `pnpm dev` again.
5. Open **/admin/login** at your local site. Enter the email and password from the private file and click **Open the review desk**. You should see **Cooperative applications** and **Account access**. [Local admin login using the default port](http://localhost:3000/admin/login)

## On the live demo website

1. Open the **tibeb-passport** project in Vercel. Click **Settings → Environment Variables → Add Environment Variable**. Select **Production**. [Open the project settings](https://vercel.com/dawud4/tibeb-passport/settings/environment-variables)
2. For **Name**, enter `TIBEB_DEMO_ADMIN_CREDENTIAL`. For **Value**, copy the entire line under **Variable value** from **.keys/demo-admin.txt**. Save. The line under **Password** is for signing in to the website.
3. Deploy the project version containing the new login page. If it is already deployed, click **Deployments → Redeploy** on the latest production deployment. Wait for **Ready**. The site's existing Devnet and Upstash database settings support this login. [Vercel’s instructions](https://vercel.com/docs/environment-variables/managing-environment-variables)
4. Open the **demo administrator sign-in** page. Enter the same email and password and click **Open the review desk**. With the demo credential set and Twilio skipped, the home page shows **Admin login** and **Try the demo**. Click **Admin login** to reach the same form. [Live admin login after deployment](https://tibeb-passport.vercel.app/admin/login)

**For the demo**, open **Cooperative applications**, **Review crafts**, or **Community and stories**. Visitors can open the shop, scanner and public passports without an account. Public customer registration still uses the separate code service. When the demo login is enabled and that service is missing, the customer pages offer guest browsing.

**When you finish**, open **My account → Sign out**. To close demo administrator access for everyone, remove `TIBEB_DEMO_ADMIN_CREDENTIAL` in Vercel and redeploy. To get a new password, run `pnpm admin:setup --rotate`, copy the new **Variable value** to Vercel and redeploy. The new deployment rejects earlier demo sessions. A demo session lasts up to two hours.

When you want to enable customer accounts another day, use the separate [phone and email setup](ACCOUNT_CODES.md).
