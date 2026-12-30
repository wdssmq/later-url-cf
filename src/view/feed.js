import { getFeedData } from '../model/read'

// XML 文本转义
function escapeXml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;')
}

function genRSS(data) {
    // Build the XML string
    let rssFeed = `<?xml version="1.0" encoding="UTF-8" ?>
      <rss version="2.0">
        <channel>
          <title>${escapeXml(data.title)}</title>
          <link>${escapeXml(data.url)}</link>
          <description>${escapeXml(data.description)}</description>
          <language>zh-CN</language>
          <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
          <pubDate>${new Date().toUTCString()}</pubDate>
          `

    // Adding items to the feed
    data.items.forEach((item) => {
        rssFeed += `
          <item>
            <title>${escapeXml(item.title)}</title>
            <link>${escapeXml(item.link)}</link>
            <description>${escapeXml(item.description)}</description>
            <pubDate>${new Date(item.pubDate).toUTCString()}</pubDate>
          </item>`
    })

    // Closing tags
    rssFeed += `
        </channel>
      </rss>`

    return rssFeed
}

export {
    getFeedData as feedView,
}

export default genRSS
