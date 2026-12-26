#import <UIKit/UIKit.h>
#import <XCTest/XCTest.h>

#import <React/RCTLog.h>
#import <React/RCTBridgeModule.h>

@interface MTJTagReader : NSObject
- (void)read:(NSString *)path resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject;
@end

#import <React/RCTRootView.h>

#define TIMEOUT_SECONDS 60
#define TEXT_TO_LOOK_FOR @"Add a piece"

@interface FleaMarketAppFrontendTests : XCTestCase

@end

@implementation FleaMarketAppFrontendTests

- (BOOL)findSubviewInView:(UIView *)view matching:(BOOL (^)(UIView *view))test
{
  if (test(view)) {
    return YES;
  }
  for (UIView *subview in [view subviews]) {
    if ([self findSubviewInView:subview matching:test]) {
      return YES;
    }
  }
  return NO;
}

- (void)testTagPhotoRecognition
{
  UIGraphicsImageRenderer *renderer = [[UIGraphicsImageRenderer alloc] initWithSize:CGSizeMake(650, 320)];
  UIImage *tag = [renderer imageWithActions:^(UIGraphicsImageRendererContext *context) {
    [UIColor.whiteColor setFill];
    [context fillRect:CGRectMake(0, 0, 650, 320)];
    [@"CARHARTT\nSIZE XL" drawAtPoint:CGPointMake(45, 45) withAttributes:@{
      NSFontAttributeName: [UIFont boldSystemFontOfSize:74],
      NSForegroundColorAttributeName: UIColor.blackColor
    }];
  }];
  NSURL *url = [NSURL fileURLWithPath:[NSTemporaryDirectory() stringByAppendingPathComponent:@"test-tag.png"]];
  XCTAssertTrue([UIImagePNGRepresentation(tag) writeToURL:url atomically:YES]);
  XCTestExpectation *read = [self expectationWithDescription:@"Read the printed size"];
  MTJTagReader *reader = [[NSClassFromString(@"MTJTagReader") alloc] init];
  XCTAssertNotNil(reader);
  [reader read:url.absoluteString resolve:^(id value) {
    XCTAssertTrue([[value uppercaseString] containsString:@"XL"]);
    XCTAssertTrue([[value uppercaseString] containsString:@"CARHARTT"]);
    [read fulfill];
  } reject:^(NSString *code, NSString *message, NSError *error) {
    XCTFail(@"Vision could not read a printed tag: %@", error);
    [read fulfill];
  }];
  [self waitForExpectationsWithTimeout:20 handler:nil];
  [[NSFileManager defaultManager] removeItemAtURL:url error:nil];
}

- (void)testRendersEmptyStockAction
{
  UIViewController *vc = [[[RCTSharedApplication() delegate] window] rootViewController];
  NSDate *date = [NSDate dateWithTimeIntervalSinceNow:TIMEOUT_SECONDS];
  BOOL foundElement = NO;

  __block NSString *redboxError = nil;
#ifdef DEBUG
  RCTSetLogFunction(
      ^(RCTLogLevel level, RCTLogSource source, NSString *fileName, NSNumber *lineNumber, NSString *message) {
        if (level >= RCTLogLevelError) {
          redboxError = message;
        }
      });
#endif

  while ([date timeIntervalSinceNow] > 0 && !foundElement && !redboxError) {
    [[NSRunLoop mainRunLoop] runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.1]];
    [[NSRunLoop mainRunLoop] runMode:NSRunLoopCommonModes beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.1]];

    foundElement = [self findSubviewInView:vc.view
                                  matching:^BOOL(UIView *view) {
                                    if ([view.accessibilityLabel isEqualToString:TEXT_TO_LOOK_FOR]) {
                                      return YES;
                                    }
                                    return NO;
                                  }];
  }

#ifdef DEBUG
  RCTSetLogFunction(RCTDefaultLogFunction);
#endif

  XCTAssertNil(redboxError, @"RedBox error: %@", redboxError);
  XCTAssertTrue(foundElement, @"Couldn't find element with text '%@' in %d seconds", TEXT_TO_LOOK_FOR, TIMEOUT_SECONDS);
}

@end
