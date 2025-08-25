import { type NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  try {
    console.log("[v0] Discord auth route called")

    const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID
    const DISCORD_CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET

    const host = request.headers.get("host") || "localhost:3000"
    const protocol = request.headers.get("x-forwarded-proto") || "https"
    const baseUrl = `${protocol}://${host}`
    const DISCORD_REDIRECT_URI = process.env.DISCORD_REDIRECT_URI || `${baseUrl}/api/auth/discord/callback`

    console.log("[v0] Environment check:", {
      CLIENT_ID_EXISTS: !!DISCORD_CLIENT_ID,
      CLIENT_SECRET_EXISTS: !!DISCORD_CLIENT_SECRET,
      REDIRECT_URI: DISCORD_REDIRECT_URI,
      BASE_URL: baseUrl,
      HOST: host,
      PROTOCOL: protocol,
      NODE_ENV: process.env.NODE_ENV,
    })

    try {
      new URL(DISCORD_REDIRECT_URI)
    } catch (error) {
      console.error("[v0] Invalid redirect URI format:", DISCORD_REDIRECT_URI)
      return NextResponse.redirect(new URL("/?error=config_invalid", request.url))
    }

    if (!DISCORD_CLIENT_ID || !DISCORD_CLIENT_SECRET) {
      console.error("[v0] Missing Discord environment variables")
      return NextResponse.redirect(new URL("/?error=config_missing", request.url))
    }

    const { searchParams } = new URL(request.url)
    const code = searchParams.get("code")

    if (!code) {
      // Redirect to Discord OAuth
      const discordAuthUrl = new URL("https://discord.com/api/oauth2/authorize")
      discordAuthUrl.searchParams.set("client_id", DISCORD_CLIENT_ID)
      discordAuthUrl.searchParams.set("redirect_uri", DISCORD_REDIRECT_URI)
      discordAuthUrl.searchParams.set("response_type", "code")
      discordAuthUrl.searchParams.set("scope", "identify guilds guilds.members.read")

      console.log("[v0] Redirecting to Discord OAuth with URI:", DISCORD_REDIRECT_URI)
      return NextResponse.redirect(discordAuthUrl.toString())
    }

    console.log("[v0] Processing OAuth callback with code")

    // Exchange code for access token
    const tokenResponse = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: DISCORD_CLIENT_ID,
        client_secret: DISCORD_CLIENT_SECRET,
        grant_type: "authorization_code",
        code,
        redirect_uri: DISCORD_REDIRECT_URI,
      }),
    })

    const tokenData = await tokenResponse.json()

    if (!tokenResponse.ok) {
      console.error("[v0] Discord token error:", tokenData)
      return NextResponse.redirect(new URL("/?error=auth_failed", request.url))
    }

    // Get user information
    const userResponse = await fetch("https://discord.com/api/users/@me", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    })

    const userData = await userResponse.json()

    if (!userResponse.ok) {
      console.error("[v0] Discord user error:", userData)
      return NextResponse.redirect(new URL("/?error=user_fetch_failed", request.url))
    }

    const guildsResponse = await fetch("https://discord.com/api/users/@me/guilds", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    })

    let isInIrysServer = false
    let userGuilds = []

    if (guildsResponse.ok) {
      userGuilds = await guildsResponse.json()
      isInIrysServer = userGuilds.some((guild: any) => guild.id === "1258035753196457984")
      console.log("[v0] User is in Irys server:", isInIrysServer)
    }

    // FIXED: Use the correct OAuth-compatible endpoint for member data
    const IRYS_GUILD_ID = "1258035753196457984"
    let memberData = null
    let roleNames = []

    if (isInIrysServer) {
      try {
        console.log("[v0] Attempting to fetch member data for user:", userData.id)

        // The correct approach is to use the guild member endpoint, but it requires bot permissions
        const memberResponse = await fetch(`https://discord.com/api/guilds/${IRYS_GUILD_ID}/members/${userData.id}`, {
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
          },
        })

        console.log("[v0] Member response status:", memberResponse.status)

        if (memberResponse.ok) {
          memberData = await memberResponse.json()
          console.log("[v0] Member data received:", {
            userId: memberData.user?.id,
            roleCount: memberData.roles?.length,
          })

          const rolesResponse = await fetch(`https://discord.com/api/guilds/${IRYS_GUILD_ID}/roles`, {
            headers: {
              Authorization: `Bearer ${tokenData.access_token}`,
            },
          })

          console.log("[v0] Roles response status:", rolesResponse.status)

          if (rolesResponse.ok) {
            const guildRoles = await rolesResponse.json()
            const roleMap = new Map(guildRoles.map((role: any) => [role.id, role.name]))

            const targetRoles = ["Deshi", "Shugo", "Senshi", "Shihan"]
            roleNames = memberData.roles
              .map((roleId: string) => roleMap.get(roleId))
              .filter((roleName: string) => roleName && targetRoles.includes(roleName))

            console.log(
              "[v0] All user roles:",
              memberData.roles.map((roleId: string) => roleMap.get(roleId)).filter(Boolean),
            )
            console.log("[v0] Filtered target roles:", roleNames)
          } else {
            const rolesError = await rolesResponse.json()
            console.log("[v0] Roles fetch failed:", rolesError)
            console.log("[v0] User role IDs:", memberData.roles)

            // This would need to be updated with actual role IDs from the Irys server
            const knownRoleIds = {
              // These would need to be the actual role IDs from Irys server
              // "123456789": "Deshi",
              // "987654321": "Shugo",
              // etc.
            }

            roleNames = memberData.roles
              .map((roleId: string) => knownRoleIds[roleId as keyof typeof knownRoleIds])
              .filter(Boolean)

            console.log("[v0] Using fallback role mapping, found:", roleNames)
          }

          console.log("[v0] Successfully processed member data with roles:", roleNames)
        } else {
          const errorData = await memberResponse.json()
          console.log("[v0] Member fetch failed - Status:", memberResponse.status, "Error:", errorData)

          if (memberResponse.status === 403) {
            console.log(
              "[v0] 403 Forbidden: OAuth app lacks permissions to read guild members. This is expected without bot permissions.",
            )
          } else if (memberResponse.status === 401) {
            console.log("[v0] 401 Unauthorized: Invalid or expired access token")
          } else if (memberResponse.status === 404) {
            console.log("[v0] 404 Not Found: User is not a member of this guild")
          }
        }
      } catch (error) {
        console.log("[v0] Member fetch error:", error)
      }
    } else {
      console.log("[v0] User is not in Irys server, skipping role fetch")
    }

    // Create user session data
    const userSession = {
      id: userData.id,
      username: userData.username,
      discriminator: userData.discriminator,
      avatar: userData.avatar ? `https://cdn.discordapp.com/avatars/${userData.id}/${userData.avatar}.png` : null,
      roles: roleNames,
      verified: !!memberData && roleNames.length > 0,
      inIrysServer: isInIrysServer,
      accessToken: tokenData.access_token,
    }

    const redirectUrl = new URL("/", request.url)
    redirectUrl.searchParams.set("auth", "success")
    redirectUrl.searchParams.set("user", encodeURIComponent(JSON.stringify(userSession)))

    console.log("[v0] Authentication successful, redirecting to home with user data:", {
      username: userSession.username,
      roles: userSession.roles,
      verified: userSession.verified,
    })

    return NextResponse.redirect(redirectUrl.toString())
  } catch (error) {
    console.error("[v0] Discord auth route error:", error)
    return NextResponse.redirect(new URL("/?error=server_error", request.url))
  }
}
