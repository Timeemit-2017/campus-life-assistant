using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using Windows.Globalization;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;
using Windows.Storage.Streams;

// Read one PNG/JPEG from stdin. No input paths, shell commands or temporary images.
internal static class LocalOcr
{
    static int Main()
    {
        try {
            Console.OutputEncoding = new UTF8Encoding(false);
            Console.Write(Recognize().GetAwaiter().GetResult());
            return 0;
        }
        catch (Exception) { return 1; }
    }

    // The system metadata is split across WinMD files, unlike the optional Windows SDK.
    // Resolve the operation adapter against the OS projection at runtime.
    static async Task<T> Await<T>(Windows.Foundation.IAsyncOperation<T> operation)
    {
        var adapter = typeof(System.WindowsRuntimeSystemExtensions).GetMethods()
            .Single(m => m.Name == "AsTask" && m.IsGenericMethod && m.GetParameters().Length == 1 &&
                m.GetParameters()[0].ParameterType.Name == "IAsyncOperation`1");
        return await (Task<T>)adapter.MakeGenericMethod(typeof(T)).Invoke(null, new object[] { operation });
    }

    static async Task<string> Recognize()
    {
        var engine = OcrEngine.TryCreateFromLanguage(new Language("zh-Hans-CN"));
        if (engine == null) throw new InvalidOperationException();
        using (var stream = new InMemoryRandomAccessStream())
        using (var output = (Stream)typeof(WindowsRuntimeStreamExtensions).GetMethods()
            .Single(m => m.Name == "AsStreamForWrite" && m.GetParameters().Length == 1)
            .Invoke(null, new object[] { stream })) {
            Console.OpenStandardInput().CopyTo(output);
            output.Flush();
            stream.Seek(0);
            var decoder = await Await(BitmapDecoder.CreateAsync(stream));
            if (decoder.PixelWidth > OcrEngine.MaxImageDimension ||
                decoder.PixelHeight > OcrEngine.MaxImageDimension ||
                (long)decoder.PixelWidth * decoder.PixelHeight > 12000000)
                throw new InvalidDataException();

            using (var bitmap = await Await(decoder.GetSoftwareBitmapAsync())) {
                var result = await Await(engine.RecognizeAsync(bitmap));
                var lines = result.Lines.Where(line => line.Words.Count > 0).Select(line => {
                    var rect = line.Words[0].BoundingRect;
                    return new {
                        text = String.Concat(line.Words.Select(word => word.Text)),
                        x = rect.X, y = rect.Y, height = rect.Height
                    };
                });
                return new JavaScriptSerializer().Serialize(lines);
            }
        }
    }
}
