# Optional customer sign-in by phone and email

Today’s password-only demo uses the [admin demo setup](ADMIN_ACCESS.md). Use the following instructions when you want to enable code delivery for customer accounts.

A regular administrator enters one email code and one SMS code on each new sign-in.

## Set up the code delivery service

1. Sign in to **Twilio Console → Home**. Copy the **Account SID**. Open **API keys and Auth tokens** and reveal the **Auth Token**. Keep the token private. [Twilio account instructions](https://help.twilio.com/articles/55716118489243)
2. Open **Verify → Services**. Create a service named **Tibeb Passport**, enable **SMS**, then copy its **Service SID**. In **Verify → Settings → Geo permissions**, check that SMS is allowed for the administrator’s country. If using a Twilio trial, verify the receiving phone number in your trial account. [Verify services](https://console.twilio.com/us1/develop/verify/services) · [Country settings](https://www.twilio.com/docs/verify/preventing-toll-fraud/verify-geo-permissions) · [Trial phone numbers](https://www.twilio.com/docs/usage/tutorials/how-to-use-your-free-trial-account)
3. In **Twilio SendGrid**, authenticate the domain you will send emails from. Go to **Dynamic Templates**, create a template, add a version with `{{twilio_code}}` in the message, make the version active, and copy the **Template ID**. Under **Settings → API Keys**, create a restricted key with **Mail Send → Mail Send** access and **Template Engine → Read Access**. [Sender authentication](https://app.sendgrid.com/settings/sender_auth) · [Dynamic templates](https://mc.sendgrid.com/dynamic-templates) · [Twilio’s email setup guide](https://www.twilio.com/docs/verify/email)
4. In **Twilio Verify → Settings → Email Integration**, choose **Create new email integration**. Enter a name, your verified sender address, sender name, SendGrid key and Template ID. Save it. Open the **Tibeb Passport** Verify service, select the **Email** tab, choose that integration and save. The SendGrid key belongs in this integration. Tibeb’s code calls Twilio Verify for both channels. [Email Integration](https://console.twilio.com/us1/develop/verify/settings/email) · [Connecting the service](https://www.twilio.com/docs/verify/email#connect-to-your-verify-service)

## Add the settings to Tibeb

1. Open the Vercel **tibeb-passport** project. Choose **Settings → Environment Variables → Add Environment Variable**. Select **Production**. Add and save each name with its own value. [Project environment settings](https://vercel.com/dawud4/tibeb-passport/settings/environment-variables)

   | Name | Value to enter |
   | --- | --- |
   | `TWILIO_ACCOUNT_SID` | Your Twilio Account SID from step 1. It starts with `AC`. |
   | `TWILIO_AUTH_TOKEN` | The Auth Token for that Twilio account. |
   | `TWILIO_VERIFY_SERVICE_SID` | The ID of the Verify service with both SMS and email enabled. It starts with `VA`. |
   | `TIBEB_ADMIN_EMAIL` | The first administrator’s own email address. |
   | `TIBEB_ADMIN_PHONE` | The same person’s mobile number with its country code. For Ethiopia use `+251` followed by the number without its initial zero. |

2. On that same screen, check for **UPSTASH_REDIS_REST_URL** and **UPSTASH_REDIS_REST_TOKEN** in Production. These connect the database that saves accounts and sign-ins. Keep an existing working connection. If missing, open the linked Upstash Redis database, copy its REST URL and writable REST token, then save those two values in Vercel. [Upstash REST credentials](https://upstash.com/docs/redis/features/restapi)
3. Open **Deployments**. Redeploy the production version that contains the new account pages, and wait for **Ready**. Changes to environment variables take effect in a new deployment. [Vercel instructions](https://vercel.com/docs/environment-variables/managing-environment-variables)
4. For a local test only, set the same named Twilio and administrator fields in your private `.env.local` and restart `pnpm dev`. Local development uses a private SQLite database when both Upstash settings are empty. Keep your local test accounts separate from production. The template showing the names is [.env.example](../.env.example).

## Open the admin desk

1. After deploying, open **Sign in** with the admin desk as your destination. If you already have another Tibeb account open, sign out first. [Sign in to the review desk](https://tibeb-passport.vercel.app/account/login?next=%2Fadmin)
2. Enter the email from `TIBEB_ADMIN_EMAIL` and select **Send sign-in code**.
3. Open that inbox. Enter the code under **One-time code** and select **Confirm code**.
4. At **Second sign-in check**, read the SMS sent to `TIBEB_ADMIN_PHONE`. Enter that code and select **Confirm code** again. Starting with your phone reverses the order of the two messages.
5. The **Review desk** opens. Seeing **Account access → Manage roles** confirms that you have administrator access. The first successful two-code sign-in creates the first administrator if their account is new. An ordinary buyer cannot assign themselves that role.

## Give another person admin access

Ask the person to **Create account** and verify their first contact. In **My account → Sign-in details**, they add their other contact and confirm its code. As an administrator, open **Review desk → Account access → Manage roles**, enter that person’s email or phone, select **Tibeb administrator**, and click **Change account role**. They sign in again and confirm both codes. [Create account](https://tibeb-passport.vercel.app/account/register) · [Review desk](https://tibeb-passport.vercel.app/admin)

## If a code does not arrive

- **“We can’t send codes right now”** appears when required Twilio settings or the hosted database settings are missing. Check the Production values, then redeploy.
- **Email is missing**. Check spam and the active template, sender and email integration on the same Verify service whose SID is in Vercel. **SMS is missing**. Check the destination number, the country setting, and your trial account’s permitted numbers.
- **“The two contacts belong to different accounts”** means the proposed administrator email and phone are already attached to separate Tibeb accounts. Use the two contacts of one person’s single account. Tibeb keeps those account records separate.
- Codes expire after ten minutes in Tibeb. Select **Start again** to request a fresh one. After too many requests, wait for the rate limit to clear.
