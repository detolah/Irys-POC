import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const { username, avatar, role, verified } = await request.json()

    if (!username || !role) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    // Create canvas for card generation
    const canvas = new OffscreenCanvas(600, 400)
    const ctx = canvas.getContext("2d")

    if (!ctx) {
      return NextResponse.json({ error: "Failed to create canvas context" }, { status: 500 })
    }

    const roleColors = {
      Deshi: { primary: "#00D4AA", secondary: "#00E5BB" }, // Irys turquoise
      Shugo: { primary: "#1E3A8A", secondary: "#3B82F6" }, // Deep blue to bright blue
      Senshi: { primary: "#0EA5E9", secondary: "#38BDF8" }, // Bright blue gradient
      Shihan: { primary: "#DC2626", secondary: "#F97316" }, // Red to orange accent
    }

    const colors = roleColors[role as keyof typeof roleColors] || roleColors.Deshi

    // Create gradient background
    const gradient = ctx.createLinearGradient(0, 0, 600, 400)
    gradient.addColorStop(0, colors.primary)
    gradient.addColorStop(1, colors.secondary)

    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 600, 400)

    ctx.fillStyle = "rgba(255, 255, 255, 0.08)"
    for (let i = 0; i < 600; i += 40) {
      for (let j = 0; j < 400; j += 40) {
        if ((i + j) % 80 === 0) {
          ctx.fillRect(i, j, 20, 20)
        }
      }
    }

    // Draw main card background
    ctx.fillStyle = "rgba(255, 255, 255, 0.98)"
    ctx.roundRect(50, 50, 500, 300, 20)
    ctx.fill()

    ctx.fillStyle = colors.primary
    ctx.roundRect(50, 50, 500, 80, [20, 20, 0, 0])
    ctx.fill()

    // Add IRYS title
    ctx.fillStyle = "white"
    ctx.font = "bold 36px Arial"
    ctx.textAlign = "center"
    ctx.fillText("IRYS", 300, 100)

    // Add subtitle
    ctx.font = "16px Arial"
    ctx.fillText("Discord Role Verification", 300, 120)

    // Draw avatar circle background
    ctx.fillStyle = "white"
    ctx.beginPath()
    ctx.arc(300, 200, 52, 0, 2 * Math.PI)
    ctx.fill()

    // Load and draw avatar if provided
    if (avatar && avatar !== "/placeholder.svg") {
      try {
        const avatarResponse = await fetch(avatar)
        const avatarBuffer = await avatarResponse.arrayBuffer()
        const avatarBlob = new Blob([avatarBuffer])
        const avatarBitmap = await createImageBitmap(avatarBlob)

        // Clip to circle
        ctx.save()
        ctx.beginPath()
        ctx.arc(300, 200, 50, 0, 2 * Math.PI)
        ctx.clip()
        ctx.drawImage(avatarBitmap, 250, 150, 100, 100)
        ctx.restore()
      } catch (error) {
        console.log("[v0] Failed to load avatar, using fallback")
        // Draw fallback avatar
        ctx.fillStyle = colors.primary
        ctx.beginPath()
        ctx.arc(300, 200, 50, 0, 2 * Math.PI)
        ctx.fill()

        ctx.fillStyle = "white"
        ctx.font = "bold 32px Arial"
        ctx.textAlign = "center"
        ctx.fillText(username.charAt(0).toUpperCase(), 300, 210)
      }
    } else {
      // Draw fallback avatar
      ctx.fillStyle = colors.primary
      ctx.beginPath()
      ctx.arc(300, 200, 50, 0, 2 * Math.PI)
      ctx.fill()

      ctx.fillStyle = "white"
      ctx.font = "bold 32px Arial"
      ctx.textAlign = "center"
      ctx.fillText(username.charAt(0).toUpperCase(), 300, 210)
    }

    // Add username
    ctx.fillStyle = "#374151"
    ctx.font = "bold 24px Arial"
    ctx.textAlign = "center"
    ctx.fillText(username, 300, 280)

    // Add role badge
    const badgeWidth = ctx.measureText(role).width + 40
    ctx.fillStyle = colors.primary
    ctx.roundRect(300 - badgeWidth / 2, 295, badgeWidth, 35, 17.5)
    ctx.fill()

    ctx.fillStyle = "white"
    ctx.font = "bold 16px Arial"
    ctx.fillText(role, 300, 315)

    if (verified) {
      ctx.fillStyle = "#00D4AA" // Irys turquoise for verified
      ctx.font = "12px Arial"
      ctx.fillText("✓ Verified", 300, 340)
    } else {
      ctx.fillStyle = "#64748B" // Neutral gray for self-reported
      ctx.font = "12px Arial"
      ctx.fillText("Self-Reported", 300, 340)
    }

    // Convert canvas to blob
    const blob = await canvas.convertToBlob({ type: "image/png" })
    const buffer = await blob.arrayBuffer()

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `attachment; filename="${username}-${role}-card.png"`,
      },
    })
  } catch (error) {
    console.error("[v0] Card generation error:", error)
    return NextResponse.json({ error: "Failed to generate card" }, { status: 500 })
  }
}

// Polyfill for roundRect if not available
declare global {
  interface CanvasRenderingContext2D {
    roundRect(x: number, y: number, width: number, height: number, radii: number | number[]): void
  }
  interface OffscreenCanvasRenderingContext2D {
    roundRect(x: number, y: number, width: number, height: number, radii: number | number[]): void
  }
}

if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, width, height, radii) {
    if (!Array.isArray(radii)) {
      radii = [radii, radii, radii, radii]
    }
    this.beginPath()
    this.moveTo(x + radii[0], y)
    this.lineTo(x + width - radii[1], y)
    this.quadraticCurveTo(x + width, y, x + width, y + radii[1])
    this.lineTo(x + width, y + height - radii[2])
    this.quadraticCurveTo(x + width, y + height, x + width - radii[2], y + height)
    this.lineTo(x + radii[3], y + height)
    this.quadraticCurveTo(x, y + height, x, y + height - radii[3])
    this.lineTo(x, y + radii[0])
    this.quadraticCurveTo(x, y, x + radii[0], y)
    this.closePath()
  }
}
