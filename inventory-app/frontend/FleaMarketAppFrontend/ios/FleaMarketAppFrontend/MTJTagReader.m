#import <React/RCTBridgeModule.h>
#import <Vision/Vision.h>

// Vision reads the temporary file made by the system camera or photo picker.
@interface MTJTagReader : NSObject <RCTBridgeModule>
@end

@implementation MTJTagReader
RCT_EXPORT_MODULE();

+ (BOOL)requiresMainQueueSetup { return NO; }

RCT_EXPORT_METHOD(read:(NSString *)uri
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
{
  NSURL *url = [NSURL URLWithString:uri];
  if (!url.isFileURL) {
    reject(@"invalid_photo", @"Choose a local photo.", nil);
    return;
  }
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
    @autoreleasepool {
      VNRecognizeTextRequest *request = [VNRecognizeTextRequest new];
      request.recognitionLevel = VNRequestTextRecognitionLevelAccurate;
      request.usesLanguageCorrection = NO; // Preserve product codes and brand spellings.
      VNImageRequestHandler *handler = [[VNImageRequestHandler alloc] initWithURL:url options:@{}];
      NSError *error = nil;
      if (![handler performRequests:@[request] error:&error]) {
        reject(@"unreadable", @"Could not read this photo.", error);
        return;
      }
      NSMutableArray<NSString *> *lines = [NSMutableArray array];
      for (VNRecognizedTextObservation *result in request.results) {
        VNRecognizedText *text = [result topCandidates:1].firstObject;
        if (text.string.length && text.confidence >= 0.5) [lines addObject:text.string];
      }
      resolve([lines componentsJoinedByString:@"\n"]);
    }
  });
}
@end
