"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Download, Shield, Users, Star, AlertCircle, CheckCircle } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"

const ROLES = [
  { name: "Deshi", description: "Apprentice level", color: "bg-secondary" },
  { name: "Shugo", description: "Guardian level", color: "bg-primary" },
  { name: "Senshi", description: "Warrior level", color: "bg-accent" },
  { name: "Shihan", description: "Master level", color: "bg-destructive" },
]

interface UserInfo {
  id: string
  username: string
  discriminator: string
  avatar: string | null
  roles: string[]
  verified: boolean
  inIrysServer: boolean
  accessToken: string
}

export default function DiscordRoleChecker() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null)
  const [selectedRole, setSelectedRole] = useState<string | null>(null)
  const [userRoles, setUserRoles] = useState<string[]>([])
  const [authError, setAuthError] = useState<string | null>(null)

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search)
    const authStatus = urlParams.get("auth")
    const userParam = urlParams.get("user")
    const error = urlParams.get("error")

    if (error) {
      if (error === "config_missing") {
        setAuthError(
          "Discord configuration is missing. Please check that DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET environment variables are set.",
        )
      } else if (error === "auth_failed") {
        setAuthError("Discord authentication failed. Please try again.")
      } else if (error === "user_fetch_failed") {
        setAuthError("Failed to fetch user information from Discord.")
      } else if (error === "server_error") {
        setAuthError("Server error occurred during authentication.")
      } else {
        setAuthError(error)
      }
    } else if (authStatus === "success" && userParam) {
      try {
        const userData = JSON.parse(decodeURIComponent(userParam))
        setUserInfo(userData)
        setIsAuthenticated(true)

        if (userData.verified && userData.roles.length > 0) {
          setUserRoles(userData.roles)
          // Auto-select first verified role
          setSelectedRole(userData.roles[0])
        } else {
          setUserRoles([])
        }

        // Clean up URL
        window.history.replaceState({}, "", "/")
      } catch (error) {
        console.error("[v0] Failed to parse user data:", error)
        setAuthError("Failed to parse user data")
      }
    }
  }, [])

  const handleDiscordAuth = () => {
    window.location.href = "/api/auth/discord"
  }

  const handleRoleToggle = (roleName: string) => {
    if (userInfo?.verified) return

    setUserRoles((prev) => {
      if (prev.includes(roleName)) {
        return prev.filter((role) => role !== roleName)
      } else {
        return [...prev, roleName]
      }
    })
  }

  const handleRoleSelect = (roleName: string) => {
    setSelectedRole(roleName)
  }

  const handleDownloadCard = async () => {
    if (!userInfo || !selectedRole) return

    console.log("[v0] Generating card for role:", selectedRole)

    try {
      const response = await fetch("/api/generate-card", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: userInfo.username,
          avatar: userInfo.avatar,
          role: selectedRole,
          verified: userInfo.verified,
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to generate card")
      }

      // Create download link
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `${userInfo.username}-${selectedRole}-card.png`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      console.log("[v0] Card downloaded successfully")
    } catch (error) {
      console.error("[v0] Failed to download card:", error)
      // You could add a toast notification here
    }
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header Section */}
      <header className="bg-primary text-primary-foreground py-8">
        <div className="container mx-auto px-4 text-center">
          <div className="flex items-center justify-center gap-3 mb-4">
            <Shield className="h-8 w-8" />
            <h1 className="text-4xl font-bold">Irys Role Badge</h1>
          </div>
          <p className="text-lg opacity-90">
            Verify your Discord roles and download your personalized contributor Card
          </p>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-4xl">
        {authError && (
          <Alert className="mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>Authentication failed: {authError}. Please try again.</AlertDescription>
          </Alert>
        )}

        {!isAuthenticated ? (
          /* Authentication Section */
          <Card className="text-center">
            <CardHeader>
              <CardTitle className="flex items-center justify-center gap-2">
                <Users className="h-6 w-6" />
                Connect Your Discord Account
              </CardTitle>
              <CardDescription>Authenticate with Discord to verify your roles on the Irys server</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-muted p-6 rounded-lg">
                <p className="text-muted-foreground mb-4">
                  Click the button below to securely connect your Discord account and verify your roles.
                </p>
                <Button onClick={handleDiscordAuth} size="lg" className="bg-[#5865F2] hover:bg-[#4752C4] text-white">
                  <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515a.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0a12.64 12.64 0 0 0-.617-1.25a.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057a19.9 19.9 0 0 0 5.993 3.03a.076.076 0 0 0 .084.028a14.09 14.09 0 0 0 1.226-1.994a.077.077 0 0 0-.041-.106a13.107 13.107 0 0 1-1.872-.892a.077.077 0 0 1-.008-.128a10.2 10.2 0 0 0 .372-.292a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127a12.299 12.299 0 0 1-1.873.892a.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028a19.839 19.839 0 0 0 6.002-3.03a.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z" />
                  </svg>
                  Authenticate with Discord
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          /* Role Verification Section */
          <div className="space-y-6">
            {/* User Info Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-3">
                  <Avatar className="h-12 w-12">
                    <AvatarImage src={userInfo?.avatar || "/placeholder.svg"} alt={userInfo?.username} />
                    <AvatarFallback>{userInfo?.username?.charAt(0)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <h2 className="text-xl">
                      {userInfo?.username}#{userInfo?.discriminator}
                    </h2>
                    <div className="flex items-center gap-2">
                      {userInfo?.inIrysServer ? (
                        <p className="text-muted-foreground">Member of Irys Server</p>
                      ) : (
                        <p className="text-muted-foreground text-orange-600">Not in Irys Server</p>
                      )}
                      {userInfo?.verified ? (
                        <Badge variant="default" className="bg-green-500">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Roles Verified
                        </Badge>
                      ) : (
                        <Badge variant="secondary">
                          <AlertCircle className="h-3 w-3 mr-1" />
                          Self-Reported
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardTitle>
              </CardHeader>
            </Card>

            {!userInfo?.inIrysServer && (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  You don't appear to be a member of the Irys server. Please join the server first, then try again.
                </AlertDescription>
              </Alert>
            )}

            {userInfo?.inIrysServer && !userInfo?.verified && (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  We couldn't automatically verify your roles. This may be because our app doesn't have permission to
                  read roles from the Irys server. Please select your roles manually below.
                </AlertDescription>
              </Alert>
            )}

            {userInfo?.verified && userRoles.length === 0 && (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  You don't appear to have any of the tracked roles (Deshi, Shugo, Senshi, Shihan) on the Irys server.
                </AlertDescription>
              </Alert>
            )}

            {/* Role Selection */}
            <Card>
              <CardHeader>
                <CardTitle>Your Roles</CardTitle>
                <CardDescription>
                  {userInfo?.verified
                    ? "Your verified roles from the Irys server"
                    : "Select the roles you have on the Irys server"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {ROLES.map((role) => {
                    const hasRole = userRoles.includes(role.name)
                    const isSelected = selectedRole === role.name

                    return (
                      <div
                        key={role.name}
                        className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                          isSelected ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"
                        } ${userInfo?.verified ? "cursor-default" : ""}`}
                        onClick={() => !userInfo?.verified && handleRoleToggle(role.name)}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="font-semibold flex items-center gap-2">
                              {role.name}
                              {hasRole && <Star className="h-4 w-4 text-primary" />}
                            </h3>
                            <p className="text-sm text-muted-foreground">{role.description}</p>
                          </div>
                          <div className="flex flex-col gap-2">
                            <Badge variant={hasRole ? "default" : "secondary"} className={hasRole ? role.color : ""}>
                              {hasRole ? "Selected" : "Not Selected"}
                            </Badge>
                            {hasRole && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleRoleSelect(role.name)
                                }}
                              >
                                Generate Card
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Card Generation */}
            {selectedRole && (
              <Card>
                <CardHeader>
                  <CardTitle>Your Irys Card</CardTitle>
                  <CardDescription>Preview and download your personalized role card</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Card Preview */}
                  <div className="bg-gradient-to-br from-primary to-secondary p-6 rounded-lg text-white text-center max-w-sm mx-auto">
                    <h2 className="text-2xl font-bold mb-2">IRYS</h2>
                    <Avatar className="h-16 w-16 mx-auto mb-3 border-2 border-white">
                      <AvatarImage src={userInfo?.avatar || "/placeholder.svg"} alt={userInfo?.username} />
                      <AvatarFallback>{userInfo?.username?.charAt(0)}</AvatarFallback>
                    </Avatar>
                    <h3 className="text-lg font-semibold">{userInfo?.username}</h3>
                    <Badge className="mt-2 bg-white text-primary">{selectedRole}</Badge>
                    {userInfo?.verified && (
                      <div className="mt-2">
                        <Badge variant="outline" className="bg-green-500/20 text-green-100 border-green-400">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Verified
                        </Badge>
                      </div>
                    )}
                  </div>

                  <div className="text-center">
                    <Button onClick={handleDownloadCard} size="lg">
                      <Download className="h-4 w-4 mr-2" />
                      Download Card
                    </Button>
                    <p className="text-sm text-muted-foreground mt-2">Perfect for sharing on X (Twitter)</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
