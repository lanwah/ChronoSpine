public class HealthResponseTests
{
    [Fact]
    public void Healthy_response_is_successful()
    {
        Assert.True(HealthResponse.Healthy.Ok);
        Assert.Equal("chronospine-api", HealthResponse.Healthy.Service);
    }
}
