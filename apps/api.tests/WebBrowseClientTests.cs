using ChronoSpine.Api.Ingest;

public class WebBrowseClientTests
{
    [Theory]
    [InlineData(
        "//duckduckgo.com/l/?uddg=https%3A%2F%2Fwww.high-flyer.cn%2Fresearch%2F&rut=abc",
        "https://www.high-flyer.cn/research/")]
    [InlineData(
        "https://duckduckgo.com/l/?uddg=https%3A%2F%2Fwww.36kr.com%2Fp%2F1",
        "https://www.36kr.com/p/1")]
    [InlineData(
        "https://example.com/article",
        "https://example.com/article")]
    public void ResolveOutboundUrl_unwraps_ddg_and_protocol_relative(string href, string expected)
    {
        Assert.Equal(expected, WebBrowseClient.ResolveOutboundUrl(href));
    }

    [Theory]
    [InlineData("")]
    [InlineData("not-a-url")]
    [InlineData("//duckduckgo.com/l/?rut=only")]
    [InlineData("file:///tmp/x")]
    public void ResolveOutboundUrl_rejects_unusable(string href)
    {
        Assert.Null(WebBrowseClient.ResolveOutboundUrl(href));
    }
}
